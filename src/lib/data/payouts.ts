import "server-only";
import { db } from "@/lib/db";
import { balancesFrom, payoutTotals } from "@/lib/payouts";
import { promoteDueEntries } from "@/lib/data/earnings";

/**
 * Reads behind the payout screens. Every entry point calls
 * `promoteDueEntries()` first: entries clear their hold on read rather than
 * on a cron, so the balance you're about to look at is computed after that
 * promotion, never one page-load behind it.
 */

export const PAYOUTS_PAGE_SIZE = 20;

/** Per-doctor balances for the admin's payout run. Doctors with nothing at all are left out — an empty row is noise on a page about money that's owed. */
export async function getDoctorBalances() {
  await promoteDueEntries();

  const doctors = await db.doctor.findMany({
    include: {
      user: { select: { name: true, email: true } },
      payoutAccount: true,
      earningEntries: { select: { netPaise: true, status: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return doctors
    .filter((doctor) => doctor.earningEntries.length > 0)
    .map((doctor) => ({
      doctorId: doctor.id,
      name: doctor.user.name,
      email: doctor.user.email,
      account: doctor.payoutAccount,
      ...balancesFrom(doctor.earningEntries),
    }))
    .sort((a, b) => b.payablePaise - a.payablePaise);
}

export async function getPayouts(statusFilter: string, page = 1) {
  const where = statusFilter === "all" ? {} : { status: statusFilter };

  const [payouts, total] = await Promise.all([
    db.payout.findMany({
      where,
      include: { doctor: { include: { user: { select: { name: true } } } }, _count: { select: { entries: true } } },
      orderBy: { initiatedAt: "desc" },
      skip: (page - 1) * PAYOUTS_PAGE_SIZE,
      take: PAYOUTS_PAGE_SIZE,
    }),
    db.payout.count({ where }),
  ]);

  return { payouts, total };
}

/** Everything the doctor's own earnings page needs, in one round trip. */
export async function getDoctorEarnings(doctorId: string) {
  await promoteDueEntries();

  const [entries, payouts, account] = await Promise.all([
    db.earningEntry.findMany({
      where: { doctorId },
      include: { appointment: { select: { patientName: true, scheduledFor: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db.payout.findMany({ where: { doctorId }, orderBy: { initiatedAt: "desc" } }),
    db.doctorPayoutAccount.findUnique({ where: { doctorId } }),
  ]);

  const commissionPaise = entries.reduce((sum, entry) => sum + entry.commissionPaise, 0);

  return { entries, payouts, account, commissionPaise, ...balancesFrom(entries) };
}

export async function getPayoutById(payoutId: string) {
  return db.payout.findUnique({
    where: { id: payoutId },
    include: {
      doctor: { include: { user: { select: { name: true, email: true } }, payoutAccount: true } },
      entries: { include: { appointment: { select: { patientName: true } } } },
    },
  });
}

/**
 * Locks a doctor's payable entries into a new draft payout.
 *
 * The lock is the `payoutId: null` clause inside a transaction — the same
 * loser-gets-zero-rows shape as `applyPhonePeResult`. A payment captured a
 * second after this runs simply isn't matched, so it lands in the next payout
 * instead of silently changing the total of one an admin is already
 * transferring against.
 *
 * Returns null when there was nothing to lock, which is what makes a
 * double-submitted form harmless rather than a second empty payout.
 */
export async function createPayoutForDoctor(doctorId: string, adminId: string) {
  await promoteDueEntries();

  return db.$transaction(async (tx) => {
    const entries = await tx.earningEntry.findMany({
      where: { doctorId, status: "payable", payoutId: null },
      orderBy: { createdAt: "asc" },
    });
    if (entries.length === 0) return null;

    const totals = payoutTotals(entries);
    const first = entries[0]!;
    const last = entries[entries.length - 1]!;

    const payout = await tx.payout.create({
      data: {
        doctorId,
        periodStart: first.createdAt,
        periodEnd: last.createdAt,
        ...totals,
        status: "draft",
        method: "manual_bank",
        initiatedById: adminId,
      },
    });

    await tx.earningEntry.updateMany({
      where: { id: { in: entries.map((entry) => entry.id) }, payoutId: null },
      data: { payoutId: payout.id },
    });

    return payout;
  });
}

/**
 * The money has left the bank. Entries become "paid" — the terminal state a
 * later refund reverses with a clawback rather than by editing this payout.
 */
export async function markPayoutPaid(payoutId: string, reference: string) {
  return db.$transaction(async (tx) => {
    const { count } = await tx.payout.updateMany({
      where: { id: payoutId, status: { in: ["draft", "processing"] } },
      data: { status: "paid", reference, paidAt: new Date(), failureReason: null },
    });
    if (count === 0) return false; // already settled by someone else

    await tx.earningEntry.updateMany({ where: { payoutId }, data: { status: "paid" } });
    return true;
  });
}

/**
 * The transfer never landed. Entries go back to `payable` with their
 * `payoutId` cleared, so the balance returns to exactly what it was and the
 * next run picks them up — nothing is stranded inside a dead payout.
 */
export async function markPayoutFailed(payoutId: string, reason: string) {
  return db.$transaction(async (tx) => {
    const { count } = await tx.payout.updateMany({
      where: { id: payoutId, status: { in: ["draft", "processing"] } },
      data: { status: "failed", failureReason: reason },
    });
    if (count === 0) return false;

    await tx.earningEntry.updateMany({
      where: { payoutId },
      data: { payoutId: null, status: "payable" },
    });
    return true;
  });
}
