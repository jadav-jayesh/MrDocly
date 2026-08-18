import "server-only";
import { db } from "@/lib/db";
import { initiateRefundIfPaid } from "@/lib/refunds";
import { recordAppointmentEvent } from "@/lib/data/appointment-events";

/**
 * What a replacement appointment inherits from the one it replaces, when the
 * patient had already paid. The commission snapshot rides along with the
 * money: this is the same rupees, moved to a new row, so re-rating it at
 * today's percent would silently rewrite what that visit earned.
 */
export type CarriedPayment = {
  amountPaise: number;
  /** PhonePe's merchant order id — @unique, so it can only live on one row. */
  orderId: string | null;
  commissionPercent: number | null;
  commissionAmountPaise: number | null;
};

type ExistingAppointment = {
  id: string;
  paymentStatus: string | null;
  paymentAmountPaise: number | null;
  phonepeOrderId: string | null;
  commissionPercent: number | null;
  commissionAmountPaise: number | null;
};

/**
 * Cancels the appointment a WhatsApp re-booking is replacing, and returns
 * whatever payment the replacement should carry forward (null when there was
 * none).
 *
 * The payment is *moved*, not copied. Leaving it on the cancelled row as well
 * would put the same rupees on two rows — one cancelled but still marked
 * "paid" with its commission intact — and any sum over captured payments
 * would count them twice. `phonepeOrderId` moves for a harder reason: it's
 * `@unique` and it's what every refund and status lookup keys on, so a
 * replacement holding a "paid" flag without it can never be refunded at all.
 *
 * A payment that never actually completed is refunded rather than carried —
 * a `payment_pending` hold that lapsed is not money the patient owes for the
 * new booking.
 */
export async function releasePaymentForReplacement(
  existing: ExistingAppointment,
): Promise<CarriedPayment | null> {
  const carried: CarriedPayment | null =
    existing.paymentStatus === "paid" && existing.paymentAmountPaise != null
      ? {
          amountPaise: existing.paymentAmountPaise,
          orderId: existing.phonepeOrderId,
          commissionPercent: existing.commissionPercent,
          commissionAmountPaise: existing.commissionAmountPaise,
        }
      : null;

  if (!carried) {
    const full = await db.appointment.findUnique({
      where: { id: existing.id },
      include: { doctor: { include: { user: true } } },
    });
    if (full) await initiateRefundIfPaid(full);
  }

  await db.appointment.update({
    where: { id: existing.id },
    data: {
      status: "cancelled",
      ...(carried
        ? {
            paymentStatus: null,
            paymentAmountPaise: null,
            paymentCompletedAt: null,
            phonepeOrderId: null,
            commissionPercent: null,
            commissionAmountPaise: null,
          }
        : {}),
    },
  });

  // The patient sees this as "moving" their appointment, but structurally it
  // is a cancellation plus a fresh row — so say so on the old one's timeline,
  // or it reads as an unexplained cancellation with no successor.
  await recordAppointmentEvent({
    appointmentId: existing.id,
    type: "cancelled",
    actor: "patient",
    detail: {
      reason: carried
        ? "Replaced by a new booking; the payment moved across to it."
        : "Replaced by a new booking.",
    },
  });

  return carried;
}
