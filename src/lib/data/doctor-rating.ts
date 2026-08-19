import "server-only";
import { db } from "@/lib/db";

/**
 * `Doctor.rating` and `Doctor.reviewCount` are a cache of the `Review` table,
 * not a second place to store an opinion.
 *
 * Lifted out of src/lib/review-request.ts so the rule has one home: anything
 * that creates, edits or deletes a Review calls this afterwards, and anything
 * that wants to repair the cache calls the same code the product uses rather
 * than a hand-written UPDATE that drifts from it.
 *
 * The two columns exist because every doctor listing sorts and renders them,
 * and an aggregate per row on that path is work the database should not
 * repeat. That is the only reason — they are never the source of truth, and a
 * value in them with no Review rows behind it is a claim about real people
 * that nothing can substantiate.
 */
export async function recomputeDoctorRating(doctorId: string): Promise<void> {
  const agg = await db.review.aggregate({
    where: { doctorId },
    _avg: { rating: true },
    _count: { rating: true },
  });

  await db.doctor.update({
    where: { id: doctorId },
    data: {
      // Null, not zero, when there are no reviews: the listing renders "No
      // reviews yet" for null and "0.0 ★" for zero, and a doctor verified
      // this morning is new, not bad.
      rating: agg._count.rating > 0 ? Math.round((agg._avg.rating ?? 0) * 10) / 10 : null,
      reviewCount: agg._count.rating,
    },
  });
}

/**
 * Rebuilds the cache for every doctor.
 *
 * For repairing a database whose columns were written directly rather than
 * derived — seeded demo values are the case this was written for. Sequential
 * on purpose: it is a maintenance pass, not a request path, and a burst of
 * concurrent writes against SQLite buys nothing but lock contention.
 */
export async function recomputeAllDoctorRatings(): Promise<{ updated: number }> {
  const doctors = await db.doctor.findMany({ select: { id: true } });
  for (const doctor of doctors) await recomputeDoctorRating(doctor.id);
  return { updated: doctors.length };
}
