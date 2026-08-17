/**
 * Period boundaries for the earnings summaries.
 *
 * Pure and separate from the query so the awkward parts — a Monday-start week,
 * and the days where the current week began in the previous month — are
 * checkable without a database.
 *
 * All boundaries are local-time, matching how a doctor reads "today".
 */

export function startOfDay(now: Date): Date {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return start;
}

/** Monday-start, to match how a working week is read in India. */
export function startOfWeek(now: Date): Date {
  const start = startOfDay(now);
  // getDay() is Sunday-based (Sun=0). Shift so Monday is 0 and Sunday is 6,
  // otherwise a Sunday would start its own week instead of ending one.
  const daysFromMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - daysFromMonday);
  return start;
}

export function startOfMonth(now: Date): Date {
  const start = startOfDay(now);
  start.setDate(1);
  return start;
}

/**
 * The earliest boundary the three summaries need, so one query can serve all
 * of them.
 *
 * Not simply month-start: in the first days of a month the current week began
 * in the previous one, and anchoring on month-start alone would silently drop
 * those days from the weekly total.
 */
export function earningsWindowStart(now: Date): Date {
  const weekStart = startOfWeek(now);
  const monthStart = startOfMonth(now);
  return weekStart < monthStart ? weekStart : monthStart;
}
