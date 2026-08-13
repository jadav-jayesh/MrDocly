import "server-only";
import { db } from "@/lib/db";
import { sendWhatsAppList, sendWhatsAppText } from "@/lib/whatsapp-api";

function normalizeDoctorName(name: string): string {
  const withoutTitle = name.trim().replace(/^dr\.\s*|^dr\s+/i, "");
  return withoutTitle ? `Dr. ${withoutTitle}` : name.trim();
}

const STARS = ["⭐", "⭐⭐", "⭐⭐⭐", "⭐⭐⭐⭐", "⭐⭐⭐⭐⭐"];

/**
 * Sent right after a doctor marks a consultation completed — the only real
 * way a patient can leave a review, since patients never log into the web
 * app. Tapping a row here just records the star rating; the actual Review
 * row (with a comment) is created once the patient's next text message
 * arrives — see the pendingReviewRating handling in the retell-webhook route.
 */
export async function requestPatientReview(appointment: { id: string; patientPhone: string | null }, doctorName: string) {
  if (!appointment.patientPhone) return;

  const name = normalizeDoctorName(doctorName);
  await sendWhatsAppList(
    appointment.patientPhone,
    `How was your visit with ${name}? Tap to rate — it only takes a second.`,
    "Rate your visit",
    STARS.map((label, i) => ({ id: `REVIEW_${appointment.id}_${i + 1}`, title: `${label} (${i + 1}/5)` }))
  ).catch((err) => console.error("Failed to send review-request list message:", err));
}

async function recomputeDoctorRating(doctorId: string) {
  const agg = await db.review.aggregate({
    where: { doctorId },
    _avg: { rating: true },
    _count: { rating: true },
  });
  await db.doctor.update({
    where: { id: doctorId },
    data: { rating: Math.round((agg._avg.rating ?? 0) * 10) / 10, reviewCount: agg._count.rating },
  });
}

/**
 * A star tap on the review-request list — creates the real Review row and
 * updates the doctor's aggregate rating RIGHT NOW, with a placeholder
 * comment. A later comment (if any) just updates this same row's text — see
 * completePendingReview.
 */
export async function handleReviewRatingTap(patientPhone: string, appointmentId: string, rating: number) {
  const appointment = await db.appointment.findUnique({ where: { id: appointmentId }, include: { doctor: { include: { user: true } } } });
  // Stale/forwarded tap (wrong patient, or the appointment no longer exists) — say nothing rather than confirm a rating that isn't really theirs.
  if (!appointment || appointment.patientPhone !== patientPhone) return;

  const review = await db.review.create({
    data: {
      doctorId: appointment.doctorId,
      patientName: appointment.patientName,
      rating,
      comment: "(No written comment)",
    },
  });
  await recomputeDoctorRating(appointment.doctorId);

  await db.appointment.update({
    where: { id: appointmentId },
    data: { pendingReviewRating: rating, pendingReviewId: review.id },
  });

  await sendWhatsAppText(
    patientPhone,
    `Thanks for the ${rating}-star rating! Reply with a quick comment about your visit if you'd like to add one.`
  ).catch((err) => console.error("Failed to send review-comment prompt:", err));
}

/**
 * Finds the most recent appointment for this phone that's still awaiting a
 * review comment — used by handleIncomingText to decide whether the
 * patient's next message should be treated as a review comment instead of
 * routed into the normal Flow-reopening path.
 */
export async function findPendingReview(patientPhone: string) {
  return db.appointment.findFirst({
    where: { patientPhone, pendingReviewRating: { not: null } },
    orderBy: { createdAt: "desc" },
    include: { doctor: { include: { user: true } } },
  });
}

/**
 * The patient's next plain-text message after rating — the rating itself
 * already counted at tap time, so this only ever UPDATES that same Review
 * row's comment text; it never creates a new one and never touches the
 * doctor's aggregate. "skip" (or anything too short) just leaves the
 * placeholder text in place.
 */
export async function completePendingReview(patientPhone: string, commentText: string) {
  const appointment = await findPendingReview(patientPhone);
  if (!appointment || appointment.pendingReviewRating == null || !appointment.pendingReviewId) return null;

  const trimmed = commentText.trim();
  if (!/^skip$/i.test(trimmed) && trimmed.length >= 2) {
    await db.review.update({ where: { id: appointment.pendingReviewId }, data: { comment: trimmed.slice(0, 1000) } });
  }

  await db.appointment.update({ where: { id: appointment.id }, data: { pendingReviewRating: null, pendingReviewId: null } });

  return { doctorName: normalizeDoctorName(appointment.doctor.user.name), rating: appointment.pendingReviewRating };
}
