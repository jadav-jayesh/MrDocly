import "server-only";
import { db } from "@/lib/db";

/**
 * Audit actions that say nothing about how the platform is doing. Logins and
 * page views are the highest-volume rows by a wide margin, so an unfiltered
 * "recent activity" list is just the last eight times somebody signed in —
 * the verifications, payouts and cancellations worth seeing never make the
 * cut.
 */
const NOISE_ACTIONS = ["login", "navigate"];

function startOfToday(): Date {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

function startOfMonth(): Date {
  const date = new Date();
  date.setDate(1);
  date.setHours(0, 0, 0, 0);
  return date;
}

/**
 * The numbers an admin actually opens this console for: is money moving, what
 * does the platform owe, and what is stuck waiting on a human.
 *
 * Everything is a count/aggregate query — no rows are loaded — so this stays
 * cheap enough to run on every dashboard hit.
 */
export async function getOverviewStats() {
  const monthStart = startOfMonth();
  const todayStart = startOfToday();
  const now = new Date();

  const paidThisMonth = { paymentStatus: "paid", paymentCompletedAt: { gte: monthStart } } as const;

  const [
    money,
    appointmentsToday,
    appointmentsMonth,
    consultationsToday,
    ledger,
    pendingDoctors,
    verifiedDoctors,
    refundsPending,
    paymentsStuck,
    payoutAccountsToReview,
  ] = await Promise.all([
    db.appointment.aggregate({
      where: paidThisMonth,
      _sum: { paymentAmountPaise: true, commissionAmountPaise: true },
      _count: true,
    }),
    db.appointment.count({ where: { scheduledFor: { gte: todayStart } } }),
    db.appointment.count({ where: { scheduledFor: { gte: monthStart } } }),
    db.appointment.count({ where: { status: "completed", scheduledFor: { gte: todayStart } } }),
    // Signed sums: a refund clawback is a negative row, so "owed" can legitimately
    // fall as refunds land rather than only ever growing.
    db.earningEntry.groupBy({ by: ["status"], _sum: { netPaise: true } }),
    db.doctor.count({ where: { verificationStatus: "pending" } }),
    db.doctor.count({ where: { verificationStatus: "verified" } }),
    db.appointment.count({ where: { refundStatus: "pending" } }),
    // Slot held for a payment that never completed and whose hold has already
    // lapsed — patient money in limbo, and a slot nobody else can book.
    db.appointment.count({
      where: { status: "payment_pending", paymentHoldExpiresAt: { lt: now } },
    }),
    db.doctorPayoutAccount.count({ where: { status: "unverified" } }),
  ]);

  const netByStatus = (status: string) =>
    ledger.find((row) => row.status === status)?._sum.netPaise ?? 0;

  return {
    revenuePaise: money._sum.paymentAmountPaise ?? 0,
    commissionPaise: money._sum.commissionAmountPaise ?? 0,
    paidBookingsMonth: money._count,

    payablePaise: netByStatus("payable"),
    onHoldPaise: netByStatus("pending"),
    paidOutPaise: netByStatus("paid"),

    appointmentsToday,
    appointmentsMonth,
    consultationsToday,

    pendingDoctors,
    verifiedDoctors,
    refundsPending,
    paymentsStuck,
    payoutAccountsToReview,
  };
}

/**
 * The three counts the sidebar badges, so the nav answers "is there work?"
 * without the admin having to open Overview first to find out.
 *
 * Counts only, deliberately kept separate from getOverviewStats: this runs on
 * EVERY admin page render (it lives in the layout), so it must stay to the
 * three queries the badges actually show rather than the dozen the dashboard
 * needs.
 */
export async function getAdminNavCounts() {
  const now = new Date();

  const [pendingDoctors, refundsPending, paymentsStuck, payoutAccountsToReview] = await Promise.all([
    db.doctor.count({ where: { verificationStatus: "pending" } }),
    db.appointment.count({ where: { refundStatus: "pending" } }),
    db.appointment.count({ where: { status: "payment_pending", paymentHoldExpiresAt: { lt: now } } }),
    db.doctorPayoutAccount.count({ where: { status: "unverified" } }),
  ]);

  return {
    // Keyed by nav href so the components stay dumb about what each number means.
    "/admin/users": pendingDoctors,
    // Both of these land an admin on the oversight table: a refund in flight
    // and a slot held by a payment that never completed are the same job —
    // something stuck that a human has to look at.
    "/admin/oversight": refundsPending + paymentsStuck,
    "/admin/payouts": payoutAccountsToReview,
  } as Record<string, number>;
}

/**
 * The last few things a human did that changed something.
 *
 * The noise filter is part of the QUERY, not a filter over the first page of
 * results: logins outnumber everything else, so a page of 20 can easily be
 * 20 logins, and post-filtering would return an empty list while the real
 * events sat on page 2.
 */
export async function getRecentAuditEvents(take = 7) {
  const events = await db.auditLog.findMany({
    where: { NOT: { action: { in: NOISE_ACTIONS } } },
    orderBy: { createdAt: "desc" },
    take,
  });

  const actorIds = [...new Set(events.map((e) => e.actorUserId).filter((id): id is string => !!id))];
  const actors = actorIds.length
    ? await db.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, name: true, email: true } })
    : [];
  const actorById = new Map(actors.map((actor) => [actor.id, actor]));

  return events.map((event) => ({
    ...event,
    actor: event.actorUserId ? (actorById.get(event.actorUserId) ?? null) : null,
  }));
}
