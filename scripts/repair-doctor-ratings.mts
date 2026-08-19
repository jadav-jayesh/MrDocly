import { PrismaClient } from "@prisma/client";

/**
 * Rebuilds `Doctor.rating` / `Doctor.reviewCount` from the `Review` table.
 *
 * Written for databases seeded before the seed created real Review rows: the
 * two columns were written directly, so every doctor advertised a rating and
 * a review count with nothing behind them — and the first genuine patient
 * review would have collapsed "402 reviews" to "1" the moment
 * recomputeDoctorRating ran.
 *
 * Deliberately narrow. `npm run db:seed` would fix the ratings too, but it
 * also deleteMany's every appointment and consultation, which on a database
 * anyone has been testing against is a far bigger loss than a wrong number.
 *
 *   npx tsx scripts/repair-doctor-ratings.mts           # recompute from truth
 *   npx tsx scripts/repair-doctor-ratings.mts --demo    # + demo reviews where none exist
 *
 * Without `--demo` this only ever derives from what is really there, and a
 * doctor with no reviews correctly ends up at "No reviews yet". `--demo`
 * materialises the same fixture rows a fresh seed now creates, for a
 * development database that should still look alive. Never run --demo against
 * production: it writes reviews no patient wrote.
 */

const db = new PrismaClient();
const withDemo = process.argv.includes("--demo");

const REVIEW_AUTHORS = [
  "Meera P.", "Arjun K.", "Sunita R.", "Vikram S.", "Priya N.", "Rahul D.",
  "Anjali M.", "Nikhil T.", "Kavya B.", "Farhan A.", "Deepa V.", "Sanjay G.",
];

const REVIEW_COMMENTS = [
  "Explained everything clearly and did not rush.",
  "Booking on WhatsApp was genuinely easy.",
  "Clinic ran on time. Rare and appreciated.",
  "Listened properly before prescribing anything.",
  "Follow-up advice was practical.",
  "Would go back without hesitation.",
];

/** Matches prisma/seed.ts, so a repaired database and a freshly seeded one agree. */
function demoReviews(doctorId: string, target: number, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const drift = i % 5 === 0 ? -1 : i % 3 === 0 ? 0 : 1;
    const rating = Math.min(5, Math.max(1, Math.round(target) + (target >= 4.5 ? Math.min(0, drift) : drift)));
    return {
      doctorId,
      patientName: REVIEW_AUTHORS[i % REVIEW_AUTHORS.length]!,
      rating,
      comment: REVIEW_COMMENTS[i % REVIEW_COMMENTS.length]!,
    };
  });
}

const doctors = await db.doctor.findMany({
  select: {
    id: true,
    rating: true,
    reviewCount: true,
    user: { select: { name: true } },
    _count: { select: { reviews: true } },
  },
});

for (const doctor of doctors) {
  const before = `${doctor.rating ?? "—"}★ / ${doctor.reviewCount}`;

  if (withDemo && doctor._count.reviews === 0 && doctor.reviewCount > 0) {
    // Only where the old seed left a phantom count. A doctor legitimately at
    // zero stays at zero — this repairs a fixture, it does not invent demand.
    const count = Math.max(4, Math.min(24, Math.round(doctor.reviewCount / 20)));
    await db.review.createMany({ data: demoReviews(doctor.id, doctor.rating ?? 4.5, count) });
  }

  const agg = await db.review.aggregate({
    where: { doctorId: doctor.id },
    _avg: { rating: true },
    _count: { rating: true },
  });

  await db.doctor.update({
    where: { id: doctor.id },
    data: {
      // Null rather than 0 for "no reviews": the listing renders null as "No
      // reviews yet" and 0 as "0.0 ★", and those say opposite things.
      rating: agg._count.rating > 0 ? Math.round((agg._avg.rating ?? 0) * 10) / 10 : null,
      reviewCount: agg._count.rating,
    },
  });

  console.log(
    `${doctor.user.name.padEnd(22)} ${before.padEnd(14)} -> ${(agg._count.rating > 0 ? `${Math.round((agg._avg.rating ?? 0) * 10) / 10}★` : "—").padEnd(6)} / ${agg._count.rating} real review(s)`,
  );
}

console.log(`\n${doctors.length} doctor(s) recomputed${withDemo ? " (demo reviews created where a phantom count existed)" : ""}.`);
await db.$disconnect();
