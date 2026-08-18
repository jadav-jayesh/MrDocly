import "server-only";
import { db } from "@/lib/db";
import { sendWhatsAppText } from "@/lib/whatsapp-api";
import { createPhonePeRefund, getPhonePeRefundStatus, isPhonePeConfigured } from "@/lib/phonepe";
import { reverseConsultationCredit } from "@/lib/data/earnings";
import { recordAppointmentEvent } from "@/lib/data/appointment-events";

const SWEEP_INTERVAL_MS = 30_000;

let started = false;

/** Idempotent — Next can re-evaluate instrumentation.ts across hot reloads in dev; only ever run one interval per server process. */
export function startRefundStatusSweep() {
  if (started) return;
  started = true;
  setInterval(() => {
    runRefundStatusSweep().catch((err) => console.error("Refund status sweep failed:", err));
  }, SWEEP_INTERVAL_MS);
}

type AppointmentWithDoctor = Awaited<ReturnType<typeof db.appointment.findFirst<{ include: { doctor: { include: { user: true } } } }>>>;

/**
 * Called the moment a doctor cancels an appointment that was already paid
 * (paymentStatus "paid") — never a separate step the doctor has to remember.
 * Never throws: PhonePe itself failing here must not block the cancellation
 * from going through; it just leaves refundStatus unset for a human to
 * notice and retry (see retryRefund below).
 */
export async function initiateRefundIfPaid(appointment: NonNullable<AppointmentWithDoctor>) {
  if (appointment.paymentStatus !== "paid" || !appointment.paymentAmountPaise || !appointment.phonepeOrderId) return;
  if (!isPhonePeConfigured()) return;
  if (appointment.refundStatus) return; // already has a refund in flight/done — never start a second one

  const merchantRefundId = `${appointment.id}-refund-${Date.now()}`;
  const initiatedAt = new Date();

  try {
    await createPhonePeRefund({
      merchantRefundId,
      originalMerchantOrderId: appointment.phonepeOrderId,
      amountPaise: appointment.paymentAmountPaise,
    });
    await db.appointment.update({
      where: { id: appointment.id },
      data: {
        refundStatus: "pending",
        refundAmountPaise: appointment.paymentAmountPaise,
        phonepeRefundId: merchantRefundId,
        refundInitiatedAt: initiatedAt,
        refundFailureReason: null,
      },
    });
    await db.refundEvent.create({
      data: {
        appointmentId: appointment.id,
        amountPaise: appointment.paymentAmountPaise,
        status: "pending",
        phonepeRefundId: merchantRefundId,
        initiatedAt,
      },
    });

    await recordAppointmentEvent({
      appointmentId: appointment.id,
      type: "refund_initiated",
      actor: "system",
      detail: { amountPaise: appointment.paymentAmountPaise },
    });

    if (appointment.patientPhone) {
      const amountRupees = (appointment.paymentAmountPaise / 100).toFixed(0);
      await sendWhatsAppText(
        appointment.patientPhone,
        `Your appointment with ${appointment.doctor.user.name} has been cancelled. Your ₹${amountRupees} payment will be refunded to your original payment method within 5-7 business days.`
      ).catch((err) => console.error("Failed to send refund-initiated text:", err));
    }
  } catch (err) {
    console.error(`Failed to initiate PhonePe refund for appointment ${appointment.id}:`, err);
    const failureReason = err instanceof Error ? err.message : String(err);
    await db.appointment.update({
      where: { id: appointment.id },
      data: { refundStatus: "failed", refundFailureReason: failureReason },
    });
    await db.refundEvent.create({
      data: {
        appointmentId: appointment.id,
        amountPaise: appointment.paymentAmountPaise,
        status: "failed",
        phonepeRefundId: merchantRefundId,
        failureReason,
        initiatedAt,
        completedAt: new Date(),
      },
    });
    await recordAppointmentEvent({
      appointmentId: appointment.id,
      type: "refund_failed",
      actor: "system",
      detail: { amountPaise: appointment.paymentAmountPaise, reason: failureReason },
    });
  }
}

/** Re-attempts a refund sitting at refundStatus "failed" — a manual retry, doesn't require refundStatus to be unset first. */
export async function retryRefund(appointmentId: string) {
  const appointment = await db.appointment.findUnique({ where: { id: appointmentId }, include: { doctor: { include: { user: true } } } });
  if (!appointment) throw new Error("Appointment not found");
  if (appointment.refundStatus !== "failed") throw new Error("Only a failed refund can be retried");
  if (!appointment.paymentAmountPaise || !appointment.phonepeOrderId) throw new Error("Appointment has no payment to refund");

  const merchantRefundId = `${appointment.id}-refund-${Date.now()}`;
  const initiatedAt = new Date();

  await createPhonePeRefund({
    merchantRefundId,
    originalMerchantOrderId: appointment.phonepeOrderId,
    amountPaise: appointment.paymentAmountPaise,
  });

  await db.appointment.update({
    where: { id: appointmentId },
    data: { refundStatus: "pending", phonepeRefundId: merchantRefundId, refundInitiatedAt: initiatedAt, refundFailureReason: null },
  });
  await db.refundEvent.create({
    data: { appointmentId, amountPaise: appointment.paymentAmountPaise, status: "pending", phonepeRefundId: merchantRefundId, initiatedAt },
  });
  await recordAppointmentEvent({
    appointmentId,
    type: "refund_initiated",
    actor: "admin",
    detail: { amountPaise: appointment.paymentAmountPaise, reason: "Manual retry after a failed refund" },
  });
}

async function runRefundStatusSweep() {
  if (!isPhonePeConfigured()) return;

  const pending = await db.appointment.findMany({
    where: { refundStatus: "pending", phonepeRefundId: { not: null } },
    include: { doctor: { include: { user: true } } },
  });

  for (const appointment of pending) {
    try {
      const result = await getPhonePeRefundStatus(appointment.phonepeRefundId!);

      if (result.state === "COMPLETED") {
        const completedAt = new Date();
        const { count } = await db.appointment.updateMany({
          where: { id: appointment.id, refundStatus: "pending" },
          data: { refundStatus: "completed", refundCompletedAt: completedAt },
        });
        if (count > 0) {
          await db.refundEvent.updateMany({
            where: { phonepeRefundId: appointment.phonepeRefundId!, status: "pending" },
            data: { status: "completed", completedAt },
          });
          // The money went back to the patient, so it can't also go to the
          // doctor: voids the credit if it hasn't been paid out yet, adds a
          // negative clawback against the next payout if it has.
          await reverseConsultationCredit(appointment.id);
          await recordAppointmentEvent({
            appointmentId: appointment.id,
            type: "refund_completed",
            actor: "system",
            detail: { amountPaise: appointment.refundAmountPaise },
          });
          if (appointment.patientPhone) {
            const amountRupees = (appointment.refundAmountPaise! / 100).toFixed(0);
            await sendWhatsAppText(
              appointment.patientPhone,
              `Your refund of ₹${amountRupees} for the cancelled appointment with ${appointment.doctor.user.name} has been completed.`
            ).catch((err) => console.error("Failed to send refund-completed text:", err));
          }
        }
      } else if (result.state === "FAILED") {
        const { count } = await db.appointment.updateMany({
          where: { id: appointment.id, refundStatus: "pending" },
          data: { refundStatus: "failed", refundFailureReason: "PhonePe reported the refund as failed" },
        });
        if (count > 0) {
          await db.refundEvent.updateMany({
            where: { phonepeRefundId: appointment.phonepeRefundId!, status: "pending" },
            data: { status: "failed", failureReason: "PhonePe reported the refund as failed", completedAt: new Date() },
          });
          await recordAppointmentEvent({
            appointmentId: appointment.id,
            type: "refund_failed",
            actor: "system",
            detail: { amountPaise: appointment.refundAmountPaise, reason: "PhonePe reported the refund as failed" },
          });
        }
        // Deliberately no WhatsApp text here — needs a human (admin retry) to resolve first.
      }
      // state === "PENDING" — leave as-is, checked again next sweep.
    } catch (err) {
      console.error(`Failed to poll PhonePe refund status for appointment ${appointment.id}:`, err);
    }
  }
}
