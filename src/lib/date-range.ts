/**
 * `?from=`/`?to=` date filtering, as `YYYY-MM-DD` strings.
 *
 * Pure and separate from the query because the `to` boundary is the classic
 * off-by-one: a bare date parses to MIDNIGHT, so filtering `to=2026-08-17`
 * with `lte` would exclude everything that happened during the 17th — the day
 * the user explicitly asked for. `to` is therefore exclusive-of-the-next-day
 * rather than inclusive-of-a-midnight-instant.
 *
 * Local time throughout, matching how an admin reads a date on screen.
 */

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Parses a `YYYY-MM-DD` input value, or null for empty/garbage. */
export function parseDateInput(raw: string | undefined): Date | null {
  if (!raw || !DATE_PATTERN.test(raw)) return null;
  const [year, month, day] = raw.split("-").map(Number) as [number, number, number];
  const date = new Date(year, month - 1, day);
  // Rejects real-looking-but-impossible dates: `new Date(2026, 1, 31)` rolls
  // forward to 3 March rather than failing, and a filter that silently means
  // a different date than the one typed is worse than one that ignores it.
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

export type DateRangeBounds = { gte?: Date; lt?: Date };

/**
 * Prisma bounds for a createdAt filter. Returns `{}` when neither end is set,
 * which spreads into a where-clause as "no constraint".
 *
 * A reversed range (from after to) is normalised rather than returned empty:
 * someone who picks the two dates in the wrong order means the span between
 * them, and showing zero rows would look like there was no data.
 */
export function dateRangeBounds(fromRaw?: string, toRaw?: string): DateRangeBounds {
  let from = parseDateInput(fromRaw);
  let to = parseDateInput(toRaw);

  if (from && to && from > to) [from, to] = [to, from];

  const bounds: DateRangeBounds = {};
  if (from) bounds.gte = from;
  if (to) {
    // Start of the following day, used with `lt` — this is what makes the
    // chosen end date fully included.
    const exclusiveEnd = new Date(to);
    exclusiveEnd.setDate(exclusiveEnd.getDate() + 1);
    bounds.lt = exclusiveEnd;
  }
  return bounds;
}

/** Whether a range is actually narrowing anything — drives the "Clear" affordance. */
export function hasDateRange(fromRaw?: string, toRaw?: string): boolean {
  return parseDateInput(fromRaw) !== null || parseDateInput(toRaw) !== null;
}
