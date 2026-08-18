import "server-only";
import { db } from "@/lib/db";
import { sendWhatsAppText, sendWhatsAppButtons } from "@/lib/whatsapp-api";
import { getPhonePeOrderStatus, isPhonePeConfigured } from "@/lib/phonepe";
import { confirmFlowBooking } from "@/lib/booking-confirmation";
import { commissionPaise, resolveCommission } from "@/lib/commission";
import { creditConsultation } from "@/lib/data/earnings";
import { recordAppointmentEvent } from "@/lib/data/appointment-events";

/**
 * Only reached if the settings row somehow doesn't exist yet — every read
 * path upserts it (src/lib/data/settings.ts), so this is a belt-and-braces
 * value that keeps a payment from being booked with no commission at all.
 * Kept in sync with `PlatformSettings.defaultCommissionPercent`'s default.
 */
const DEFAULT_COMMISSION_PERCENT = 10;

// The REAL fix for instant confirmation is PhonePe's own webhook
// (src/app/api/payments/phonepe-webhook/route.ts) pushing the moment payment
// completes — but that requires registering the webhook URL + credentials in
// PhonePe's merchant dashboard, a manual step outside this codebase. Until
// that's done, confirmation depends entirely on this poll, so it's kept short.
const SWEEP_INTERVAL_MS = 5_000;

let started = false;

/** Idempotent — Next can re-evaluate instrumentation.ts across hot reloads in dev; only ever run one interval per server process. */
export function startPaymentStatusSweep() {
  if (started) return;
  started = true;
  setInterval(() => {
    runPaymentStatusSweep().catch((err) => console.error("Payment status sweep failed:", err));
  }, SWEEP_INTERVAL_MS);
}

type PendingAppointment = Awaited<ReturnType<typeof db.appointment.findMany<{ include: { doctor: { include: { user: true } } } }>>>[number];

/**
 * Applies a COMPLETED/FAILED PhonePe result to one appointment. Shared by the
 * webhook route (fires the instant PhonePe pushes a result) and the polling
 * sweep below (fallback for whenever the webhook doesn't arrive).
 *
 * Guards the DB write with `updateMany({ where: { paymentStatus: "pending" } })`
 * so that if the webhook and the sweep both observe the same result at
 * nearly the same time, only one of them actually applies the side effects —
 * the loser's updateMany matches zero rows and returns false.
 */
export async function applyPhonePeResult(appointment: PendingAppointment, result: { state: string }): Promise<boolean> {
  const isHeldFlowBooking = appointment.status === "payment_pending";

  if (result.state === "COMPLETED") {
    // Stamp the commission that applies RIGHT NOW. Recomputing it later from
    // the doctor's current rate would silently rewrite what past visits
    // earned every time an admin renegotiates a rate.
    const settings = await db.platformSettings.findUnique({ where: { id: "default" } });
    const { percent } = resolveCommission(
      appointment.doctor.commissionPercent,
      settings?.defaultCommissionPercent ?? DEFAULT_COMMISSION_PERCENT,
      // Master switch off = launch-phase free mode; the snapshot below is then
      // a real, permanent 0% for this payment, not a missing value.
      settings?.commissionEnabled ?? true,
    );
    const amountPaise = appointment.paymentAmountPaise ?? 0;

    const commission = commissionPaise(amountPaise, percent);
    const { count } = await db.appointment.updateMany({
      where: { id: appointment.id, paymentStatus: "pending" },
      data: {
        paymentStatus: "paid",
        paymentCompletedAt: new Date(),
        commissionPercent: percent,
        commissionAmountPaise: commission,
      },
    });
    if (count === 0) return false; // already resolved by the other path

    // Past the guard, so exactly once per payment — same placement rule as
    // creditConsultation below.
    await recordAppointmentEvent({
      appointmentId: appointment.id,
      type: "payment_completed",
      actor: "patient",
      detail: { amountPaise },
    });

    // Past the guard above, so this runs once per payment even when the
    // webhook and the polling sweep observe the same result together. What
    // the doctor is owed for this visit, on hold until it clears.
    await creditConsultation({
      appointmentId: appointment.id,
      doctorId: appointment.doctorId,
      grossPaise: amountPaise,
      commissionPaise: commission,
    });

    if (isHeldFlowBooking) {
      await confirmFlowBooking(appointment.id);
    } else if (appointment.patientPhone) {
      await sendWhatsAppText(
        appointment.patientPhone,
        `Payment received — ₹${(appointment.paymentAmountPaise! / 100).toFixed(0)} for your appointment with ${appointment.doctor.user.name}. Thank you! See you at your visit.`
      );
    }
    return true;
  }

  if (result.state === "FAILED") {
    const { count } = await db.appointment.updateMany({
      where: { id: appointment.id, paymentStatus: "pending" },
      data: { paymentStatus: "failed", ...(isHeldFlowBooking ? { status: "cancelled" } : {}) },
    });
    if (count === 0) return false;

    await recordAppointmentEvent({
      appointmentId: appointment.id,
      type: "payment_failed",
      actor: "patient",
      detail: { amountPaise: appointment.paymentAmountPaise },
    });
    if (isHeldFlowBooking) {
      await recordAppointmentEvent({
        appointmentId: appointment.id,
        type: "cancelled",
        actor: "system",
        detail: { reason: "Payment wasn't completed, so the held slot was released." },
      });
    }

    if (appointment.patientPhone) {
      if (isHeldFlowBooking) {
        await sendWhatsAppButtons(
          appointment.patientPhone,
          `Payment wasn't completed, so your hold on the appointment with ${appointment.doctor.user.name} has been released.`,
          [{ id: `RESCHEDULE_${appointment.id}`, title: "Reschedule" }]
        );
      } else {
        await sendWhatsAppText(
          appointment.patientPhone,
          `We couldn't confirm your payment for the appointment with ${appointment.doctor.user.name}. Please reply here if you'd like a new payment link.`
        );
      }
    }
    return true;
  }

  return false; // still PENDING — nothing to do yet
}

async function runPaymentStatusSweep() {
  if (!isPhonePeConfigured()) return; // nothing to poll — payment flow was never started for anyone

  const pending = await db.appointment.findMany({
    where: { paymentStatus: "pending", phonepeOrderId: { not: null } },
    include: { doctor: { include: { user: true } } },
  });

  for (const appointment of pending) {
    const isHeldFlowBooking = appointment.status === "payment_pending";

    try {
      const result = await getPhonePeOrderStatus(appointment.phonepeOrderId!);
      const resolved = await applyPhonePeResult(appointment, result);

      if (!resolved && isHeldFlowBooking && appointment.paymentHoldExpiresAt && appointment.paymentHoldExpiresAt < new Date()) {
        // PhonePe still reports this as unresolved, but our own (shorter) hold
        // window has already elapsed — release the slot rather than waiting
        // on PhonePe's own longer link expiry.
        const { count } = await db.appointment.updateMany({
          where: { id: appointment.id, paymentStatus: "pending" },
          data: { status: "cancelled", paymentStatus: "failed" },
        });
        if (count > 0) {
          await recordAppointmentEvent({
            appointmentId: appointment.id,
            type: "hold_expired",
            actor: "system",
            detail: { amountPaise: appointment.paymentAmountPaise },
          });
        }
        if (count > 0 && appointment.patientPhone) {
          await sendWhatsAppButtons(
            appointment.patientPhone,
            `Your booking hold for ${appointment.doctor.user.name} has expired since payment wasn't completed in time.`,
            [{ id: `RESCHEDULE_${appointment.id}`, title: "Reschedule" }]
          );
        }
      }
      // state === "PENDING" and hold not yet expired — leave as-is, checked again next sweep.
    } catch (err) {
      console.error(`Failed to poll PhonePe status for appointment ${appointment.id}:`, err);
    }
  }
}
