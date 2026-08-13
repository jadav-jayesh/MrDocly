import { DAYS, DAY_LABELS, normalizeDayAvailability, type DayAvailability } from "@/lib/validation/profile";

/**
 * Turning a doctor's stored weekly hours into "the next time a patient can
 * actually see them".
 *
 * Deliberately not marked `server-only`: this is pure date arithmetic over a
 * JSON string, it has no Prisma import, and keeping it importable from a test
 * file (and, if ever needed, from a client component re-rendering the label
 * in the visitor's own timezone) is worth more than the belt-and-braces
 * import guard the data layer around it already carries.
 *
 * What this answers is "when does this doctor next open", not "when is this
 * doctor next free" — booked appointments are not consulted. That is the
 * honest scope for a public marketing listing: it never claims a specific
 * slot is bookable, and the booking itself happens over WhatsApp where real
 * availability is checked. Widening it to subtract booked slots would mean
 * exposing per-doctor appointment density on an unauthenticated endpoint,
 * which is a patient-privacy leak dressed up as a feature.
 */

type DayKey = (typeof DAYS)[number];

export type NextSlot = {
  /** ISO 8601, so a consumer can reformat in its own locale/timezone. */
  at: string;
  /** Pre-rendered in the app server's timezone, e.g. "Today, 6:30 PM". */
  label: string;
};

/** Rounded up to this grid so the label never reads "Today, 6:37 PM". */
const SLOT_GRANULARITY_MINUTES = 30;

/**
 * How far ahead of "right now" the first same-day slot is allowed to be
 * offered. Without it, a visitor loading the page at 4:59 PM is told the
 * doctor is free at 5:00 PM, which is true for sixty seconds.
 */
const SAME_DAY_LEAD_MINUTES = 30;

/** How many days forward to look before giving up and reporting no slot. */
const SEARCH_HORIZON_DAYS = 14;

/** `Date.getDay()` is Sunday-first; `DAYS` is Monday-first. */
function dayKeyOf(date: Date): DayKey {
  const jsDay = date.getDay();
  return DAYS[jsDay === 0 ? 6 : jsDay - 1] ?? "mon";
}

/** "09:30" → 570. Returns null for anything that isn't HH:MM. */
function minutesOfDay(time: unknown): number | null {
  if (typeof time !== "string") return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function parseWeek(raw: string): Partial<Record<DayKey, DayAvailability>> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const record = parsed as Record<string, unknown>;
    return Object.fromEntries(DAYS.map((d) => [d, normalizeDayAvailability(record[d])]));
  } catch {
    return {};
  }
}

function formatLabel(slot: Date, dayOffset: number): string {
  const time = slot
    .toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true })
    // en-IN renders "6:30 pm" in some ICU builds and "6:30 PM" in others.
    // Normalising here keeps the rendered card identical across the machines
    // this runs on instead of quietly varying by Node build.
    .replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());

  if (dayOffset === 0) return `Today, ${time}`;
  if (dayOffset === 1) return `Tomorrow, ${time}`;
  // Full day name past the "tomorrow" horizon — "Mon" and "Tue" are easy to
  // misread as each other at 12px, and there is room on the pill.
  return `${DAY_LABELS[dayKeyOf(slot)]}, ${time}`;
}

/**
 * @param availabilityJson the `Doctor.availability` column, verbatim.
 * @param now injectable for tests; defaults to the current time.
 * @returns the next opening within {@link SEARCH_HORIZON_DAYS}, or null when
 *   the doctor has no enabled days at all (or malformed hours) — callers are
 *   expected to render "Availability on request" rather than invent a time.
 */
export function nextAvailableSlot(availabilityJson: string, now: Date = new Date()): NextSlot | null {
  const week = parseWeek(availabilityJson);

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const earliestToday =
    Math.ceil((nowMinutes + SAME_DAY_LEAD_MINUTES) / SLOT_GRANULARITY_MINUTES) * SLOT_GRANULARITY_MINUTES;

  for (let dayOffset = 0; dayOffset < SEARCH_HORIZON_DAYS; dayOffset += 1) {
    const date = new Date(now);
    date.setDate(date.getDate() + dayOffset);
    date.setHours(0, 0, 0, 0);

    const day = week[dayKeyOf(date)];
    if (!day?.enabled || day.sessions.length === 0) continue;

    // A day can have more than one session now (e.g. morning + evening) —
    // check each and keep the earliest one that still has room today.
    let earliestInDay: number | null = null;
    for (const session of day.sessions) {
      const start = minutesOfDay(session.start);
      const end = minutesOfDay(session.end);
      if (start === null || end === null || end <= start) continue;

      // On day 0 the doctor may already be mid-session or done for the day.
      const slotMinutes = dayOffset === 0 ? Math.max(start, earliestToday) : start;
      if (slotMinutes >= end) continue;

      if (earliestInDay === null || slotMinutes < earliestInDay) earliestInDay = slotMinutes;
    }
    if (earliestInDay === null) continue;

    const slot = new Date(date);
    slot.setMinutes(earliestInDay);

    return { at: slot.toISOString(), label: formatLabel(slot, dayOffset) };
  }

  return null;
}
