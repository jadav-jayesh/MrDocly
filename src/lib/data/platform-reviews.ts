import "server-only";
import { db } from "@/lib/db";
import type { PlatformStatsInput } from "@/lib/platform-rating";

/**
 * A doctor's rating of MrDocly — reads and writes.
 *
 * Paired with the pure `src/lib/platform-rating.ts` the same way
 * `src/lib/data/payouts.ts` pairs with `src/lib/payouts.ts`: the rule about
 * what may be published lives there and is tested without a database, the
 * queries live here.
 */

export type DoctorPlatformReview = { rating: number; comment: string | null; sharePublicly: boolean; updatedAt: Date };

export async function getPlatformReviewForDoctor(doctorId: string): Promise<DoctorPlatformReview | null> {
  return db.platformReview.findUnique({
    where: { doctorId },
    select: { rating: true, comment: true, sharePublicly: true, updatedAt: true },
  });
}

/**
 * Records or replaces one doctor's rating.
 *
 * An upsert rather than a create: the unique doctorId means a second submit
 * is a doctor changing their mind, which should move their score rather than
 * add a second vote to the average.
 */
export async function upsertPlatformReview(input: {
  doctorId: string;
  rating: number;
  comment: string | null;
  sharePublicly: boolean;
}): Promise<void> {
  await db.platformReview.upsert({
    where: { doctorId: input.doctorId },
    create: {
      doctorId: input.doctorId,
      rating: input.rating,
      comment: input.comment,
      // Consent cannot outlive the words it was given for: a doctor who
      // rewrites their comment re-answers the question with it.
      sharePublicly: input.sharePublicly && !!input.comment,
    },
    update: {
      rating: input.rating,
      comment: input.comment,
      sharePublicly: input.sharePublicly && !!input.comment,
    },
  });
}

export type PublicTestimonial = {
  id: string;
  quote: string;
  name: string;
  specialty: string;
  city: string | null;
  photoUrl: string | null;
};

/**
 * The quotes on /doctor — real doctors, in their own words, who ticked the
 * box.
 *
 * Every condition here is load-bearing. Consent, obviously. A comment,
 * because a star with no sentence is not a testimonial. Four or better,
 * because a marketing section quoting a two-star review is not honest
 * balance, it is a mistake. And verified + active, so a quote never outlives
 * the account behind it.
 *
 * Name, specialty and city come from the doctor's own profile, which is
 * already public on the listing — this adds their words, not new personal
 * data. No photo is invented: `photoUrl` is null for most, and the consumer
 * falls back to initials exactly as the doctor cards do.
 */
export async function getPublicTestimonials(limit = 3): Promise<PublicTestimonial[]> {
  const rows = await db.platformReview.findMany({
    where: {
      sharePublicly: true,
      rating: { gte: 4 },
      comment: { not: null },
      doctor: { verificationStatus: "verified", user: { active: true } },
    },
    // Highest rated first, then most recently updated: a fresh quote reads as
    // a product people are using now, not one they used to.
    orderBy: [{ rating: "desc" }, { updatedAt: "desc" }],
    take: limit,
    select: {
      id: true,
      comment: true,
      doctor: {
        select: { specialty: true, city: true, photoUrl: true, user: { select: { name: true } } },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    quote: row.comment!,
    name: row.doctor.user.name,
    specialty: row.doctor.specialty,
    city: row.doctor.city,
    photoUrl: row.doctor.photoUrl,
  }));
}

/**
 * The raw aggregate behind the public claim on /doctor.
 *
 * Deliberately returns the unfiltered numbers and leaves the "may we say this
 * out loud" decision to `publishablePlatformStats`, so the thresholds are
 * testable on their own and the same aggregate can feed an internal view that
 * wants the truth regardless of how small it is.
 *
 * The doctor count matches every other public surface: verified, and whose
 * user account is still active.
 */
export async function getPlatformStats(): Promise<PlatformStatsInput> {
  const [ratings, doctorCount] = await Promise.all([
    db.platformReview.aggregate({ _avg: { rating: true }, _count: { rating: true } }),
    db.doctor.count({ where: { verificationStatus: "verified", user: { active: true } } }),
  ]);

  return {
    averageRating: ratings._avg.rating,
    ratingCount: ratings._count.rating,
    doctorCount,
  };
}
