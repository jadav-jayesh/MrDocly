/**
 * What the marketing site is allowed to claim about how doctors rate MrDocly.
 *
 * Pure, like src/lib/commission.ts and src/lib/payouts.ts, for the same
 * reason: the rule that decides whether a public number gets published is
 * worth testing without a database in the way.
 *
 * The thresholds are the whole point. An average over three responses is not
 * a rating, it is three opinions with a decimal point, and printing "5.0/5"
 * next to "3 doctors" reads as a new product pretending to be an established
 * one. Below the line the stat is withheld rather than shrunk or rounded up —
 * the page shows one fewer number, which is the honest failure mode.
 */

/**
 * Under twenty responses a single unhappy doctor swings the average by a
 * quarter point, which is more movement than the number is claiming to
 * measure.
 *
 * A default, not a constant: PLATFORM_MIN_RATINGS overrides it. Note it is
 * unreachable on a small roster — one rating per doctor means twenty
 * responses need twenty verified doctors.
 */
export const MIN_RATINGS_TO_PUBLISH = 20;

/**
 * A doctor count only persuades another doctor once it reads as a community
 * rather than a pilot. Twenty-five is the point where "doctors like me are
 * already here" stops being a stretch. Overridden by PLATFORM_MIN_DOCTORS.
 */
export const MIN_DOCTORS_TO_PUBLISH = 25;

/** Both thresholds, as the caller chooses to set them. */
export type PlatformThresholds = { minRatings: number; minDoctors: number };

/** Raw aggregate, straight from the database — every field always present. */
export type PlatformStatsInput = {
  /** Mean of every PlatformReview.rating, or null when there are none. */
  averageRating: number | null;
  ratingCount: number;
  /** Verified, active doctors. */
  doctorCount: number;
};

/**
 * What may actually be shown. A null field means "not enough behind this to
 * say it out loud" and the consumer renders nothing at all for that stat —
 * never a zero, never a placeholder.
 */
export type PublishablePlatformStats = {
  averageRating: number | null;
  ratingCount: number;
  doctorCount: number | null;
};

export function publishablePlatformStats(
  input: PlatformStatsInput,
  thresholds: PlatformThresholds = { minRatings: MIN_RATINGS_TO_PUBLISH, minDoctors: MIN_DOCTORS_TO_PUBLISH },
): PublishablePlatformStats {
  const hasEnoughRatings = input.ratingCount >= thresholds.minRatings && input.averageRating !== null;

  return {
    // Rounded to one decimal at the edge rather than in the database, so the
    // stored average keeps its precision for anyone auditing it later.
    averageRating: hasEnoughRatings ? Math.round(input.averageRating! * 10) / 10 : null,
    // Always published: it is the sample size for the average above, and a
    // rating shown without one is the claim people rightly distrust. Zero is
    // a fine answer here because the average it qualifies is hidden anyway.
    ratingCount: Math.max(0, Math.trunc(input.ratingCount)),
    doctorCount: input.doctorCount >= thresholds.minDoctors ? input.doctorCount : null,
  };
}
