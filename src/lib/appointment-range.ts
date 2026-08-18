/**
 * The date presets behind the doctor's appointment list (`?range=`).
 *
 * Pure and free of `server-only` on purpose — the preset list feeds a client
 * `<select>`, and the bounds are the kind of off-by-one-prone arithmetic worth
 * testing without a database (see appointment-range.test.ts).
 *
 * Bounds are half-open `[gte, lt)` in LOCAL time, matching `dateRangeBounds`
 * in src/lib/date-range.ts, so a range ending "today" includes every minute of
 * today rather than stopping at midnight.
 */

export const APPOINTMENT_RANGES = [
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "week", label: "Next 7 days" },
  { value: "upcoming", label: "Today & later" },
  { value: "past", label: "Before today" },
  { value: "all", label: "All dates" },
] as const;

export type AppointmentRange = (typeof APPOINTMENT_RANGES)[number]["value"];

/** Anything unrecognised (or absent) falls back to today — the clinic's default view. */
export function resolveAppointmentRange(raw: string | undefined): AppointmentRange {
  return APPOINTMENT_RANGES.some((r) => r.value === raw) ? (raw as AppointmentRange) : "today";
}

function startOfDay(date: Date, dayOffset = 0): Date {
  const start = new Date(date);
  start.setDate(start.getDate() + dayOffset);
  start.setHours(0, 0, 0, 0);
  return start;
}

/** Prisma bounds for a `scheduledFor` filter. `all` returns `{}` — no constraint. */
export function appointmentRangeBounds(
  range: AppointmentRange,
  now: Date = new Date(),
): { gte?: Date; lt?: Date } {
  switch (range) {
    case "today":
      return { gte: startOfDay(now), lt: startOfDay(now, 1) };
    case "tomorrow":
      return { gte: startOfDay(now, 1), lt: startOfDay(now, 2) };
    case "week":
      return { gte: startOfDay(now), lt: startOfDay(now, 7) };
    case "upcoming":
      // From the START of today, not from this instant: an appointment at 9am
      // that the doctor is running late for is still upcoming to them.
      return { gte: startOfDay(now) };
    case "past":
      return { lt: startOfDay(now) };
    case "all":
      return {};
  }
}

/**
 * Whether a booking falls on a LATER calendar day than the reference date.
 *
 * The doctor's list now shows future bookings, so "Start consultation" has to
 * stop being offered (and stop being accepted) for a patient who is not due in
 * until tomorrow — starting one writes a draft consultation and flips the
 * appointment to in_consultation, which would corrupt tomorrow's queue.
 */
export function isFutureDay(value: Date, now: Date = new Date()): boolean {
  return startOfDay(new Date(value)).getTime() > startOfDay(now).getTime();
}

/** Past-facing ranges read newest-first; everything else reads next-up-first. */
export function appointmentSortDirection(range: AppointmentRange): "asc" | "desc" {
  return range === "past" || range === "all" ? "desc" : "asc";
}
