import "server-only";
import { db } from "@/lib/db";
import { DAYS, normalizeDayAvailability, type Session } from "@/lib/validation/profile";

type DayKey = (typeof DAYS)[number];

// Active statuses that hold a slot — "payment_pending" holds it too (a
// WhatsApp Flow booking awaiting PhonePe payment shouldn't be offered to a
// second patient until it's released: paid → confirmed keeps it excluded,
// failed/expired → cancelled frees it, since cancelled isn't in this list).
const ACTIVE_STATUSES = ["requested", "confirmed", "in_consultation", "payment_pending"];

// A slot literally one minute from now is technically "in the future" but no
// patient can actually get there that fast — minimum lead time before a
// candidate slot is offered at all.
const MIN_LEAD_MINUTES = 15;

export type AvailableSlot = {
  startIso: string;
  label: string;
};

/** Local YYYY-MM-DD key for a date — must match the key a doctor's per-date override is saved under. */
export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function dayKeyOf(date: Date): DayKey {
  const jsDay = date.getDay();
  return DAYS[jsDay === 0 ? 6 : jsDay - 1] ?? "mon";
}

/** "09:30" -> 570. Returns null for anything that isn't HH:MM. */
function minutesOfTime(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function parseWeek(raw: string): Partial<Record<DayKey, { enabled: boolean; sessions: Session[] }>> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const record = parsed as Record<string, unknown>;
    return Object.fromEntries(DAYS.map((d) => [d, normalizeDayAvailability(record[d])]));
  } catch {
    return {};
  }
}

function parseSessions(json: string): Session[] {
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s): s is Record<string, unknown> => !!s && typeof s === "object")
      .map((s) => ({
        start: typeof s.start === "string" ? s.start : "09:00",
        end: typeof s.end === "string" ? s.end : "17:00",
        maxPatients: typeof s.maxPatients === "number" && s.maxPatients >= 1 ? Math.floor(s.maxPatients) : 1,
      }));
  } catch {
    return [];
  }
}

/**
 * A date's real sessions — a per-date override (if the doctor set one for
 * that exact date) takes priority over the doctor's recurring weekly
 * pattern. An override with no sessions ("[]") means "closed", not "fall
 * back to the weekly schedule".
 */
function sessionsForDate(
  date: Date,
  week: Partial<Record<DayKey, { enabled: boolean; sessions: Session[] }>>,
  overrideByDate: Map<string, { sessionsJson: string }>
): Session[] {
  const dateKey = toDateKey(date);
  const override = overrideByDate.get(dateKey);
  if (override) return parseSessions(override.sessionsJson);
  const day = week[dayKeyOf(date)];
  return day?.enabled ? day.sessions : [];
}

/**
 * Computes real, discrete, not-yet-booked appointment start times for a
 * doctor from their `availability` (weekly sessions per day, each with its
 * own `maxPatients`) and `slotMinutes` (per-patient duration) — e.g. Monday
 * 10:00-13:00 at 15-minute slots becomes 10:00, 10:15, 10:30, ... — instead
 * of quoting the whole session window as one option. A slot stays offered
 * as long as fewer than `maxPatients` active bookings already share that
 * exact start time — more than one patient can be booked into the same
 * slot when a session allows it.
 *
 * By default looks ahead `daysAhead` days and returns at most `limit` slots
 * in chronological order — but that "soonest N" window can silently exclude
 * a specific later date the patient actually asked about (e.g. if today
 * alone still has more than `limit` slots left, a valid slot tomorrow never
 * makes the list). Pass `forDate` (YYYY-MM-DD) to instead return every
 * available slot on that ONE specific day, ignoring the soonest-N window.
 */
export async function getUpcomingSlots(
  doctorId: string,
  opts: { daysAhead?: number; limit?: number; forDate?: string } = {}
): Promise<AvailableSlot[]> {
  const limit = opts.limit ?? (opts.forDate ? 20 : 6);

  const doctor = await db.doctor.findUnique({ where: { id: doctorId } });
  if (!doctor) return [];

  const week = parseWeek(doctor.availability);
  if (Object.keys(week).length === 0) return [];

  const slotMinutes = doctor.slotMinutes || 15;
  const now = new Date();
  const earliestBookable = now.getTime() + MIN_LEAD_MINUTES * 60_000;

  let dayOffsets: number[];
  if (opts.forDate) {
    const target = new Date(`${opts.forDate}T00:00:00`);
    if (Number.isNaN(target.getTime())) return [];
    const todayMidnight = new Date(now);
    todayMidnight.setHours(0, 0, 0, 0);
    const diffDays = Math.round((target.getTime() - todayMidnight.getTime()) / 86_400_000);
    if (diffDays < 0) return []; // that date has already passed
    dayOffsets = [diffDays];
  } else {
    const daysAhead = opts.daysAhead ?? 14;
    dayOffsets = Array.from({ length: daysAhead + 1 }, (_, i) => i);
  }

  const rangeEnd = new Date(now.getTime() + (Math.max(...dayOffsets) + 1) * 24 * 60 * 60 * 1000);

  // Per-date overrides — set by the doctor for one specific date — take
  // priority over the weekly recurring pattern for that date.
  const dateKeys = dayOffsets.map((offset) => {
    const day = new Date(now);
    day.setDate(day.getDate() + offset);
    day.setHours(0, 0, 0, 0);
    return toDateKey(day);
  });
  const overrides = await db.doctorAvailabilityOverride.findMany({
    where: { doctorId, date: { in: dateKeys } },
  });
  const overrideByDate = new Map(overrides.map((o) => [o.date, o]));

  const booked = await db.appointment.findMany({
    where: {
      doctorId,
      status: { in: ACTIVE_STATUSES },
      scheduledFor: { gte: now, lte: rangeEnd },
    },
    select: { scheduledFor: true },
  });
  // How many active bookings already share each exact start time — a slot
  // is offered while this count is below that session's maxPatients.
  const countByTime = new Map<number, number>();
  for (const b of booked) {
    const t = b.scheduledFor.getTime();
    countByTime.set(t, (countByTime.get(t) ?? 0) + 1);
  }

  const slots: AvailableSlot[] = [];
  for (const dayOffset of dayOffsets) {
    if (slots.length >= limit) break;
    const day = new Date(now);
    day.setDate(day.getDate() + dayOffset);
    day.setHours(0, 0, 0, 0);

    const sessions = sessionsForDate(day, week, overrideByDate);

    for (const session of sessions) {
      if (slots.length >= limit) break;
      const startMinutes = minutesOfTime(session.start);
      const endMinutes = minutesOfTime(session.end);
      if (startMinutes === null || endMinutes === null) continue;

      const sessionEnd = new Date(day);
      sessionEnd.setHours(0, endMinutes, 0, 0);

      let cursor = new Date(day);
      cursor.setHours(0, startMinutes, 0, 0);

      while (cursor.getTime() + slotMinutes * 60_000 <= sessionEnd.getTime() && slots.length < limit) {
        const slotStart = cursor.getTime();
        const bookedCount = countByTime.get(slotStart) ?? 0;
        if (slotStart >= earliestBookable && bookedCount < session.maxPatients) {
          slots.push({ startIso: cursor.toISOString(), label: formatSlotLabel(cursor) });
        }
        cursor = new Date(cursor.getTime() + slotMinutes * 60_000);
      }
    }
  }

  return slots;
}

/**
 * Looks up the session (and therefore capacity) a chosen scheduledFor falls
 * into — called once, at booking time. Returns null if the time doesn't
 * land inside any configured session (shouldn't normally happen for a slot
 * that came from getUpcomingSlots).
 */
export async function findSessionForScheduledAt(
  doctorId: string,
  scheduledFor: Date
): Promise<{ slotMinutes: number; maxPatients: number } | null> {
  const doctor = await db.doctor.findUnique({ where: { id: doctorId } });
  if (!doctor) return null;

  const override = await db.doctorAvailabilityOverride.findUnique({
    where: { doctorId_date: { doctorId, date: toDateKey(scheduledFor) } },
  });

  const sessions = override
    ? parseSessions(override.sessionsJson)
    : (() => {
        const day = parseWeek(doctor.availability)[dayKeyOf(scheduledFor)];
        return day?.enabled ? day.sessions : [];
      })();

  const minutesOfDay = scheduledFor.getHours() * 60 + scheduledFor.getMinutes();
  for (const session of sessions) {
    const startMinutes = minutesOfTime(session.start);
    const endMinutes = minutesOfTime(session.end);
    if (startMinutes === null || endMinutes === null) continue;
    if (minutesOfDay >= startMinutes && minutesOfDay < endMinutes) {
      return { slotMinutes: doctor.slotMinutes || 15, maxPatients: session.maxPatients };
    }
  }
  return null;
}

export function formatSlotLabel(date: Date): string {
  const weekday = date.toLocaleDateString("en-US", { weekday: "long" });
  const time = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
  return `${weekday}, ${time}`;
}

// Weekday names are a small, fixed vocabulary — a static dictionary is
// correct and instant here, unlike doctor names/cities (unbounded, DB-driven
// text) which have no translation cache in this port (English-only for now).
const WEEKDAY_HI: Record<string, string> = {
  Sunday: "रविवार",
  Monday: "सोमवार",
  Tuesday: "मंगलवार",
  Wednesday: "बुधवार",
  Thursday: "गुरुवार",
  Friday: "शुक्रवार",
  Saturday: "शनिवार",
};
const WEEKDAY_GU: Record<string, string> = {
  Sunday: "રવિવાર",
  Monday: "સોમવાર",
  Tuesday: "મંગળવાર",
  Wednesday: "બુધવાર",
  Thursday: "ગુરુવાર",
  Friday: "શુક્રવાર",
  Saturday: "શનિવાર",
};

/** Same as formatSlotLabel, but with the weekday name in the given language. */
export function formatSlotLabelForLang(date: Date, lang: "EN" | "HI" | "GU"): string {
  const weekday = date.toLocaleDateString("en-US", { weekday: "long" });
  const time = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
  const localizedWeekday = lang === "HI" ? WEEKDAY_HI[weekday] : lang === "GU" ? WEEKDAY_GU[weekday] : weekday;
  return `${localizedWeekday ?? weekday}, ${time}`;
}
