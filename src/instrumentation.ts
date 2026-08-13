/**
 * Runs once when the Next.js server starts. Kicks off the pre-appointment
 * WhatsApp reminder sweep, the PhonePe payment-status sweep, and the PhonePe
 * refund-status sweep — this app has no separate worker process, so all
 * three loops live inside the same long-running Next server instead.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { startReminderSweep } = await import("@/lib/reminders");
  startReminderSweep();

  const { startPaymentStatusSweep } = await import("@/lib/payments");
  startPaymentStatusSweep();

  const { startRefundStatusSweep } = await import("@/lib/refunds");
  startRefundStatusSweep();
}
