/** Inclusive local-day bounds [00:00:00.000, 23:59:59.999] for the given date (defaults to today). */
export function getDayRange(date: Date = new Date()): { gte: Date; lte: Date } {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return { gte: start, lte: end };
}
