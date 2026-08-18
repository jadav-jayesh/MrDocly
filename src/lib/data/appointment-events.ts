import "server-only";
import { db } from "@/lib/db";
import type {
  AppointmentActor,
  AppointmentEventDetail,
  AppointmentEventType,
} from "@/lib/appointment-events";

/**
 * Appends one row to an appointment's history.
 *
 * Swallows its own errors, deliberately. Every call site here sits inside
 * something that matters more than the bookkeeping: a booking, a payment, a
 * refund. A failed history write must never be the reason a patient's slot
 * doesn't get created or their money doesn't move — same call made by
 * `creditConsultation` in lib/data/earnings.ts, for the same reason.
 *
 * Consequence worth naming: the timeline is best-effort, not a ledger. It's
 * the right trade for a narrative view, and the wrong one for money — which
 * is why refunds keep their own RefundEvent rows and earnings keep
 * EarningEntry, both written in the transaction they belong to.
 */
export async function recordAppointmentEvent(input: {
  appointmentId: string;
  type: AppointmentEventType;
  actor: AppointmentActor;
  actorUserId?: string | null;
  detail?: AppointmentEventDetail;
}) {
  try {
    await db.appointmentEvent.create({
      data: {
        appointmentId: input.appointmentId,
        type: input.type,
        actor: input.actor,
        actorUserId: input.actorUserId ?? null,
        detailJson: JSON.stringify(input.detail ?? {}),
      },
    });
  } catch (err) {
    console.error(`Failed to record "${input.type}" event for appointment ${input.appointmentId}:`, err);
  }
}
