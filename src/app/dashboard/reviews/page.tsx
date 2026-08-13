import type { Metadata } from "next";
import { Star } from "lucide-react";
import { requireDoctor } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Patient Reviews — MrDocly" };
export const dynamic = "force-dynamic";

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn("size-3.5", n <= rating ? "fill-warning text-warning" : "text-border-strong")}
          aria-hidden
        />
      ))}
    </div>
  );
}

export default async function ReviewsPage() {
  const user = await requireDoctor();

  const [reviews, doctor] = await Promise.all([
    db.review.findMany({ where: { doctorId: user.doctorId }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.doctor.findUnique({ where: { id: user.doctorId }, select: { rating: true, reviewCount: true } }),
  ]);

  // Sent only when a patient tapped a star but never followed up with a
  // comment (see requestPatientReview / handleReviewRatingTap) — still a
  // real rating, just not written out, so it's shown differently from a
  // genuinely blank comment rather than hidden.
  const isPlaceholder = (comment: string) => comment === "(No written comment)";

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-semibold text-[1.375rem] text-ink">Patient Reviews</h1>
          <p className="text-[13.5px] text-ink-muted">What patients are saying after their WhatsApp-booked visits.</p>
        </div>
        <Card className="flex items-center gap-3 px-4 py-2.5">
          <span className="icon-plate icon-plate-warning size-9">
            <Star className="size-4" aria-hidden strokeWidth={2} />
          </span>
          <div>
            <p className="font-semibold text-[1.125rem] tabular-nums leading-none text-ink">
              {doctor?.rating != null ? doctor.rating.toFixed(1) : "—"}
              <span className="ml-1 text-[12px] font-normal text-ink-muted">/ 5</span>
            </p>
            <p className="text-[11.5px] text-ink-muted">
              {doctor && doctor.reviewCount > 0 ? `${doctor.reviewCount} review${doctor.reviewCount === 1 ? "" : "s"}` : "No reviews yet"}
            </p>
          </div>
        </Card>
      </div>

      <div className="card overflow-hidden">
        {reviews.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-5 py-14 text-center">
            <span className="icon-plate icon-plate-brand size-11">
              <Star className="size-5" aria-hidden strokeWidth={2} />
            </span>
            <p className="text-[13.5px] text-ink-muted">
              No reviews yet. Patients are asked to rate their visit after you mark a WhatsApp-booked consultation
              completed.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {reviews.map((review) => (
              <li key={review.id} className="px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Stars rating={review.rating} />
                    <p className="text-[13.5px] font-medium text-ink">{review.patientName}</p>
                  </div>
                  <p className="text-[12px] tabular-nums text-ink-muted">
                    {review.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
                <p className={cn("mt-1.5 text-[13px] leading-relaxed", isPlaceholder(review.comment) ? "italic text-ink-faint" : "text-ink-soft")}>
                  {isPlaceholder(review.comment) ? "No written comment." : review.comment}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
