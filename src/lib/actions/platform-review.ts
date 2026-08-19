"use server";

import { revalidatePath } from "next/cache";
import { requireDoctorAccount } from "@/lib/auth/guards";
import { logAudit } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/request-info";
import { upsertPlatformReview } from "@/lib/data/platform-reviews";
import { platformReviewSchema } from "@/lib/validation/platform-review";
import type { ActionResult } from "@/lib/actions/types";

/**
 * A doctor rating MrDocly itself.
 *
 * `requireDoctorAccount` rather than `requireDoctor`: only a doctor whose
 * account is live has actually used the product, and a rating from someone
 * still waiting on verification would be a rating of the sign-up form.
 *
 * The doctor id comes from the session and is never accepted as an argument,
 * so nobody can vote on another doctor's behalf — which, with one row per
 * doctor, would also silently overwrite that doctor's real answer.
 */
export async function savePlatformReviewAction(input: unknown): Promise<ActionResult> {
  const user = await requireDoctorAccount();

  const parsed = platformReviewSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Pick a rating from 1 to 5." };
  }

  const comment = parsed.data.comment.trim();
  await upsertPlatformReview({
    doctorId: user.doctorId,
    rating: parsed.data.rating,
    comment: comment || null,
    sharePublicly: parsed.data.sharePublicly,
  });

  await logAudit({
    actorUserId: user.id,
    action: "platform_review.save",
    resourceType: "PlatformReview",
    resourceId: user.doctorId,
    ipAddress: await getClientIp(),
    // The score is in the trail, the prose is not: the comment can name a
    // patient or a colleague, and this log is read by every admin.
    metadata: { rating: parsed.data.rating, sharePublicly: parsed.data.sharePublicly },
  });

  revalidatePath("/dashboard");
  return { success: true };
}
