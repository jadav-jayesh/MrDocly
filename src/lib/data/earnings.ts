import "server-only";
import { db } from "@/lib/db";
import { consultationEntry, reversalEntry } from "@/lib/payouts";

/**
 * Every write to the earnings ledger goes through this module, so "when does
 * a doctor get credited, and when does that credit come back" is answerable
 * from one file rather than from three call sites in three sweeps.
 */

/** Kept in sync with `PlatformSettings.payoutHoldDays`' own default — only reached if the settings row somehow doesn't exist yet. */
const DEFAULT_HOLD_DAYS = 3;

async function holdDays(): Promise<number> {
  const settings = await db.platformSettings.findUnique({ where: { id: "default" } });
  return settings?.payoutHoldDays ?? DEFAULT_HOLD_DAYS;
}

/**
 * Credits a captured payment. Called from `applyPhonePeResult` inside the
 * branch that has already won the race to mark the payment paid, so it runs
 * exactly once per payment even when the webhook and the polling sweep see
 * the same result together.
 *
 * `appointmentId` is unique on the ledger, so a duplicate is impossible at
 * the DB level too — the catch below is for that belt-and-braces case, not
 * the expected path: a payment that is genuinely captured must never fail to
 * confirm a booking just because its bookkeeping row already existed.
 */
export async function creditConsultation(input: {
  appointmentId: string;
  doctorId: string;
  grossPaise: number;
  commissionPaise: number;
}): Promise<void> {
  try {
    await db.earningEntry.create({
      data: consultationEntry({ ...input, now: new Date(), holdDays: await holdDays() }),
    });
  } catch (err) {
    console.error(`Failed to write earning entry for appointment ${input.appointmentId}:`, err);
  }
}

/**
 * Follows a payment to the appointment that replaces it (a WhatsApp
 * reschedule). A move, never a second credit — same rupees, new row.
 *
 * Works on `updateMany` so a reschedule of an appointment that predates the
 * ledger is a no-op rather than a crash.
 */
export async function moveConsultationCredit(fromAppointmentId: string, toAppointmentId: string): Promise<void> {
  await db.earningEntry.updateMany({
    where: { appointmentId: fromAppointmentId },
    data: { appointmentId: toAppointmentId },
  });
}

/**
 * Undoes a credit once a refund completes.
 *
 * Two different situations, deliberately handled differently:
 *
 * - Not paid out yet (`pending`/`payable`) — the entry is voided. The money
 *   never left, so there is nothing to claw back.
 * - Already paid out (`paid`) — the settled entry is left exactly as it is
 *   and a NEGATIVE reversal is added, which nets off against the doctor's
 *   next payout. Editing a payout that has already been transferred would
 *   make the ledger disagree with the bank.
 */
export async function reverseConsultationCredit(appointmentId: string): Promise<void> {
  const entry = await db.earningEntry.findUnique({ where: { appointmentId } });
  if (!entry) return; // predates the ledger, or was never a paid appointment

  if (entry.status === "void") return; // already reversed

  if (entry.status === "paid") {
    await db.earningEntry.create({
      data: reversalEntry({
        doctorId: entry.doctorId,
        original: entry,
        note: `Refund of appointment ${appointmentId}, already paid out`,
      }),
    });
    return;
  }

  // Guarded on the statuses that are still reversible: if a payout run locked
  // this entry a moment ago, the updateMany matches nothing and the next
  // sweep sees it as "paid" and takes the branch above instead.
  await db.earningEntry.updateMany({
    where: { id: entry.id, status: { in: ["pending", "payable"] } },
    data: { status: "void", note: `Refunded before payout` },
  });
}

/**
 * Promotes entries whose hold has elapsed. Called on balance reads rather
 * than from a cron: the answer only matters when someone is looking at it,
 * and a sweep that runs on read can never drift out of date.
 *
 * All three conditions have to hold — the hold window elapsed, the visit
 * actually happened, and no refund is in flight or done on it. A no-show
 * whose appointment never reaches "completed" therefore stays on hold rather
 * than quietly becoming payable.
 */
export async function promoteDueEntries(): Promise<void> {
  await db.earningEntry.updateMany({
    where: {
      status: "pending",
      availableAt: { lte: new Date() },
      appointment: { is: { status: "completed", refundStatus: null } },
    },
    data: { status: "payable" },
  });
}
