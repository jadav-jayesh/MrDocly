import "server-only";
import { db } from "@/lib/db";
import { DAYS } from "@/lib/validation/profile";

type DayKey = (typeof DAYS)[number];
type DayHours = { enabled: boolean; start: string; end: string };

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

function parseWeek(raw: string): Partial<Record<DayKey, DayHours>> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Partial<Record<DayKey, DayHours>>;
  } catch {
    return {};
  }
}

/**
 * Computes real, discrete, not-yet-booked appointment start times for a
 * doctor from their `availability` (weekly open/close hours, one session per
 * day) and `slotMinutes` (per-patient duration) — e.g. Monday 10:00-13:00 at
 * 15-minute slots becomes 10:00, 10:15, 10:30, ... — instead of quoting the
 * whole session window as one option.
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
    select: { scheduledFor: true, slotMinutes: true },
  });
  // Each booking's OWN slotMinutes (captured at the moment it was booked) is
  // used for its busy window — not the doctor's current setting — so a
  // doctor changing "minutes per patient" later never makes an older
  // booking look shorter/longer than it really was.
  const bookedTimes = booked.map((b) => ({ time: b.scheduledFor.getTime(), slotMinutes: b.slotMinutes }));

  const slots: AvailableSlot[] = [];
  for (const dayOffset of dayOffsets) {
    if (slots.length >= limit) break;
    const day = new Date(now);
    day.setDate(day.getDate() + dayOffset);
    day.setHours(0, 0, 0, 0);

    const dateKey = toDateKey(day);
    const override = overrideByDate.get(dateKey);
    const hours: DayHours | undefined = override
      ? override.isClosed
        ? undefined
        : { enabled: true, start: override.start ?? "", end: override.end ?? "" }
      : week[dayKeyOf(day)];
    if (!hours?.enabled) continue;

    const startMinutes = minutesOfTime(hours.start);
    const endMinutes = minutesOfTime(hours.end);
    if (startMinutes === null || endMinutes === null) continue;

    const sessionEnd = new Date(day);
    sessionEnd.setHours(0, endMinutes, 0, 0);

    let cursor = new Date(day);
    cursor.setHours(0, startMinutes, 0, 0);

    while (cursor.getTime() + slotMinutes * 60_000 <= sessionEnd.getTime() && slots.length < limit) {
      const slotStart = cursor.getTime();
      const slotEnd = slotStart + slotMinutes * 60_000;
      // Overlap check (not just exact-match) — a booking doesn't necessarily
      // land on the current slot grid (e.g. doctor changed slotMinutes
      // since), so a candidate slot must be excluded whenever its window
      // overlaps a booking's window at all.
      const overlapsBooking = bookedTimes.some((b) => {
        const bookedDuration = (b.slotMinutes || slotMinutes) * 60_000;
        return b.time < slotEnd && b.time + bookedDuration > slotStart;
      });
      if (slotStart >= earliestBookable && !overlapsBooking) {
        slots.push({ startIso: cursor.toISOString(), label: formatSlotLabel(cursor) });
      }
      cursor = new Date(cursor.getTime() + slotMinutes * 60_000);
    }
  }

  return slots;
}

/**
 * Looks up the doctor's slotMinutes at the moment a chosen scheduledFor was
 * booked — called once, at booking time, so the result gets stored on the
 * appointment itself rather than re-derived later from whatever the doctor's
 * current setting says. Returns null if the time doesn't land inside any
 * configured session (shouldn't normally happen for a slot that came from
 * getUpcomingSlots).
 */
export async function findSlotMinutesForScheduledAt(doctorId: string, scheduledFor: Date): Promise<number | null> {
  const doctor = await db.doctor.findUnique({ where: { id: doctorId } });
  if (!doctor) return null;

  const override = await db.doctorAvailabilityOverride.findUnique({
    where: { doctorId_date: { doctorId, date: toDateKey(scheduledFor) } },
  });

  const hours: DayHours | undefined = override
    ? override.isClosed
      ? undefined
      : { enabled: true, start: override.start ?? "", end: override.end ?? "" }
    : parseWeek(doctor.availability)[dayKeyOf(scheduledFor)];
  if (!hours?.enabled) return null;

  const startMinutes = minutesOfTime(hours.start);
  const endMinutes = minutesOfTime(hours.end);
  if (startMinutes === null || endMinutes === null) return null;
  const minutesOfDay = scheduledFor.getHours() * 60 + scheduledFor.getMinutes();
  if (minutesOfDay >= startMinutes && minutesOfDay < endMinutes) return doctor.slotMinutes || 15;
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
