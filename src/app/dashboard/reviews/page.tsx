import type { Metadata } from "next";
import { Star } from "lucide-react";
import { requireDoctor } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";
import { Pager } from "@/components/ui/Pager";

export const metadata: Metadata = { title: "Patient Reviews — MrDocly" };
export const dynamic = "force-dynamic";

function Stars({ rating, size = "size-3.5" }: { rating: number; size?: string }) {
  return (
    <div className="flex items-center gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn(size, n <= rating ? "fill-warning text-warning" : "text-border-strong")}
          aria-hidden
        />
      ))}
    </div>
  );
}

const PAGE_SIZE = 25;

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await requireDoctor();
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);

  const [reviews, reviewCount, ratingGroups, doctor] = await Promise.all([
    db.review.findMany({
      where: { doctorId: user.doctorId },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.review.count({ where: { doctorId: user.doctorId } }),
    db.review.groupBy({ by: ["rating"], where: { doctorId: user.doctorId }, _count: { rating: true } }),
    db.doctor.findUnique({ where: { id: user.doctorId }, select: { rating: true, reviewCount: true } }),
  ]);
  const totalPages = Math.max(1, Math.ceil(reviewCount / PAGE_SIZE));

  // Sent only when a patient tapped a star but never followed up with a
  // comment (see requestPatientReview / handleReviewRatingTap) — still a
  // real rating, just not written out, so it's shown differently from a
  // genuinely blank comment rather than hidden.
  const isPlaceholder = (comment: string) => comment === "(No written comment)";

  const breakdown = [5, 4, 3, 2, 1].map((n) => ({
    n,
    count: ratingGroups.find((g) => g.rating === n)?._count.rating ?? 0,
  }));
  const maxBreakdownCount = Math.max(1, ...breakdown.map((b) => b.count));

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Patient Reviews</h1>
        <p className="text-[13.5px] text-ink-muted">What patients are saying after their WhatsApp-booked visits.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_1fr]">
        <Card className="flex flex-col gap-5 p-5">
          <div className="flex items-center gap-4">
            <span className="icon-plate icon-plate-warning size-12">
              <Star className="size-5" aria-hidden strokeWidth={2} />
            </span>
            <div>
              <p className="font-semibold text-[1.75rem] tabular-nums leading-none text-ink">
                {doctor?.rating != null ? doctor.rating.toFixed(1) : "—"}
                <span className="ml-1 text-[13px] font-normal text-ink-muted">/ 5</span>
              </p>
              <div className="mt-1.5">
                <Stars rating={doctor?.rating != null ? Math.round(doctor.rating) : 0} />
              </div>
              <p className="mt-1 text-[11.5px] text-ink-muted">
                {doctor && doctor.reviewCount > 0 ? `${doctor.reviewCount} review${doctor.reviewCount === 1 ? "" : "s"}` : "No reviews yet"}
              </p>
            </div>
          </div>

          {reviewCount > 0 && (
            <div className="space-y-1.5 border-t border-border pt-4">
              {breakdown.map(({ n, count }) => (
                <div key={n} className="flex items-center gap-2">
                  <span className="w-2.5 shrink-0 text-[11.5px] tabular-nums text-ink-muted">{n}</span>
                  <Star className="size-3 shrink-0 fill-warning text-warning" aria-hidden />
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-sunken">
                    <div
                      className="h-full rounded-full bg-warning"
                      style={{ width: `${(count / maxBreakdownCount) * 100}%` }}
                    />
                  </div>
                  <span className="w-4 shrink-0 text-right text-[11.5px] tabular-nums text-ink-muted">{count}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="card overflow-hidden">
          {reviewCount === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-5 py-14 text-center">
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
                <li key={review.id} className="flex gap-3 px-5 py-4">
                  <div className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-[12px] font-bold text-brand">
                    {initials(review.patientName, "P")}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <p className="text-[13.5px] font-medium text-ink">{review.patientName}</p>
                        <Stars rating={review.rating} />
                      </div>
                      <p className="shrink-0 text-[12px] tabular-nums text-ink-muted">
                        {review.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </p>
                    </div>
                    <p className={cn("mt-1.5 text-[13px] leading-relaxed", isPlaceholder(review.comment) ? "italic text-ink-faint" : "text-ink-soft")}>
                      {isPlaceholder(review.comment) ? "No written comment." : review.comment}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Pager page={page} totalPages={totalPages} basePath="/dashboard/reviews" />
        </div>
      </div>
    </div>
  );
}
