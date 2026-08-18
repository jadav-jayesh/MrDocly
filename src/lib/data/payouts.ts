import "server-only";
import { db } from "@/lib/db";
import { balancesFrom, payoutTotals } from "@/lib/payouts";
import { earningsWindowStart, startOfDay, startOfMonth, startOfWeek } from "@/lib/period";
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
      payoutAccounts: { orderBy: { method: "asc" } },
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
      // `account` stays singular and means the destination the next transfer
      // goes to — every payout gate reads this one. `accounts` carries the
      // others so the admin can verify a doctor's UPI ID before the doctor
      // switches to it.
      account: doctor.payoutAccounts.find((a) => a.isPrimary) ?? null,
      accounts: doctor.payoutAccounts,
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
/**
 * Net earned today, this week and this month.
 *
 * Bucketed by when the entry was CREDITED (`createdAt`), not by the
 * appointment date. Two reasons: reversals and adjustments have no
 * appointment to date them by, and these sit beside Available / On hold /
 * Lifetime paid, which are all ledger-state figures — dating them differently
 * would leave a doctor unable to reconcile the row.
 *
 * `void` entries are excluded: a refunded visit was never the doctor's money,
 * so it should never have appeared in a period total either.
 *
 * One query, not three. The window starts at whichever of month-start and
 * week-start is EARLIER — in the first days of a month the current week began
 * in the previous one, and anchoring on month-start alone would silently drop
 * those days from the weekly figure.
 */
export async function getEarningsByPeriod(doctorId: string, now = new Date()) {
  const windowStart = earningsWindowStart(now);

  const entries = await db.earningEntry.findMany({
    where: { doctorId, status: { not: "void" }, createdAt: { gte: windowStart } },
    select: { netPaise: true, createdAt: true },
  });

  const sumSince = (from: Date) =>
    entries.reduce((total, entry) => (entry.createdAt >= from ? total + entry.netPaise : total), 0);

  return {
    todayPaise: sumSince(startOfDay(now)),
    weekPaise: sumSince(startOfWeek(now)),
    monthPaise: sumSince(startOfMonth(now)),
  };
}

export async function getDoctorEarnings(doctorId: string) {
  await promoteDueEntries();

  const [entries, payouts, accounts] = await Promise.all([
    db.earningEntry.findMany({
      where: { doctorId },
      include: { appointment: { select: { patientName: true, scheduledFor: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db.payout.findMany({ where: { doctorId }, orderBy: { initiatedAt: "desc" } }),
    db.doctorPayoutAccount.findMany({ where: { doctorId }, orderBy: { method: "asc" } }),
  ]);

  const commissionPaise = entries.reduce((sum, entry) => sum + entry.commissionPaise, 0);
  const periods = await getEarningsByPeriod(doctorId);

  return { entries, payouts, accounts, commissionPaise, ...periods, ...balancesFrom(entries) };
}

export async function getPayoutById(payoutId: string) {
  return db.payout.findUnique({
    where: { id: payoutId },
    include: {
      doctor: { include: { user: { select: { name: true, email: true } }, payoutAccounts: true } },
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
