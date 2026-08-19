"use client";

import { useState, useTransition } from "react";
import { Star, Check } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { savePlatformReviewAction } from "@/lib/actions/platform-review";

/**
 * How a doctor rates MrDocly.
 *
 * The other direction from the patient review a doctor receives: this is the
 * number the /doctor marketing page claims, which until now had no way of
 * being produced at all.
 *
 * Stars are a real radio group rather than buttons — a rating is a single
 * choice from an ordered set, which is what radios already are, and it means
 * arrow keys work and a screen reader announces "3 of 5" without any ARIA
 * being invented here.
 *
 * The comment is optional and stays optional: a star is one tap, a sentence
 * is a decision, and demanding both costs far more responses than the prose
 * is worth.
 */
export function RatePlatformCard({
  existing,
}: {
  existing: { rating: number; comment: string | null; sharePublicly: boolean } | null;
}) {
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState(existing?.comment ?? "");
  const [sharePublicly, setSharePublicly] = useState(existing?.sharePublicly ?? false);
  // Collapsed to a summary once answered, so a doctor who has already rated
  // sees an acknowledgement rather than the same ask every single visit.
  const [editing, setEditing] = useState(!existing);
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const submit = () => {
    if (rating < 1) {
      push({ title: "Pick a rating first", variant: "error" });
      return;
    }
    startTransition(async () => {
      const result = await savePlatformReviewAction({ rating, comment, sharePublicly });
      if (result.success) {
        push({ title: "Thanks — that helps a lot", variant: "success" });
        setEditing(false);
        return;
      }
      push({ title: "Couldn't save that", description: result.error, variant: "error" });
    });
  };

  if (!editing) {
    return (
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-success-soft text-success">
              <Check className="size-4" aria-hidden />
            </span>
            <div>
              <p className="text-[13.5px] font-medium text-ink">You rated MrDocly {rating} out of 5</p>
              <p className="text-[12.5px] text-ink-muted">
                {sharePublicly
                  ? "Your comment may appear on the MrDocly site with your name."
                  : "Thanks — it shapes what we build next."}
              </p>
            </div>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
            Change
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="py-5">
        <p className="text-[14px] font-semibold text-ink">How is MrDocly working for you?</p>
        <p className="mt-0.5 text-[12.5px] text-ink-muted">
          Your score is only ever published as an anonymous average. Your comment stays private
          unless you say otherwise below.
        </p>

        <fieldset
          className="mt-4"
          // Leaving the row clears the preview, or a star stays lit after the
          // pointer has gone and reads as the current selection.
          onMouseLeave={() => setHovered(0)}
        >
          <legend className="sr-only">Rate MrDocly from 1 to 5</legend>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((value) => {
              const lit = value <= (hovered || rating);
              return (
                <label
                  key={value}
                  onMouseEnter={() => setHovered(value)}
                  className="cursor-pointer rounded-md p-1 focus-within:ring-2 focus-within:ring-brand/40"
                >
                  <input
                    type="radio"
                    name="platform-rating"
                    value={value}
                    checked={rating === value}
                    onChange={() => setRating(value)}
                    className="sr-only"
                  />
                  <span className="sr-only">{value} out of 5</span>
                  <Star
                    aria-hidden
                    className={`size-7 transition-colors ${
                      lit ? "fill-[#f5a524] text-[#f5a524]" : "text-border-strong"
                    }`}
                    strokeWidth={lit ? 0 : 1.6}
                  />
                </label>
              );
            })}
          </div>
        </fieldset>

        <Textarea
          className="mt-4"
          rows={2}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder="Anything you'd change? (optional)"
          aria-label="What would you change about MrDocly? Optional."
        />

        {/* Offered only once there is something to publish. A consent box
            above an empty field asks a doctor to agree to nothing, and it
            would still be ticked when they later write a sentence they never
            meant to share. */}
        {comment.trim() ? (
          <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-xl bg-surface-sunken p-3">
            <input
              type="checkbox"
              checked={sharePublicly}
              onChange={(event) => setSharePublicly(event.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-[var(--brand)]"
            />
            <span className="text-[12.5px] leading-relaxed text-ink-soft">
              MrDocly may show this comment publicly with my name, specialty and city.
              <span className="block text-ink-muted">You can turn this off any time.</span>
            </span>
          </label>
        ) : null}

        <div className="mt-3 flex justify-end gap-2">
          {existing ? (
            <Button size="sm" variant="ghost" disabled={isPending} onClick={() => setEditing(false)}>
              Cancel
            </Button>
          ) : null}
          <Button size="sm" disabled={isPending} onClick={submit}>
            {isPending ? "Saving…" : existing ? "Update rating" : "Send rating"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
