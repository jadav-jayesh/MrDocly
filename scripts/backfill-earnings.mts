/**
 * Backfills the earnings ledger from payments captured before it existed.
 *
 *   npx tsx scripts/backfill-earnings.mts           # dry run, prints the plan
 *   npx tsx scripts/backfill-earnings.mts --apply   # writes
 *
 * Idempotent: an appointment that already has an entry is skipped, so a
 * re-run after a partial failure is safe. Uses PrismaClient directly rather
 * than src/lib/data/earnings.ts — that module is `server-only`, and the
 * status rules here are backfill-specific anyway (a payment captured three
 * weeks ago has already served its hold).
 */
import { PrismaClient } from "@prisma/client";
import { consultationEntry, formatPaise } from "../src/lib/payouts";

const db = new PrismaClient();
const apply = process.argv.includes("--apply");

const settings = await db.platformSettings.findUnique({ where: { id: "default" } });
const holdDays = settings?.payoutHoldDays ?? 3;

const paid = await db.appointment.findMany({
  where: { paymentStatus: "paid", paymentAmountPaise: { gt: 0 } },
  include: { earningEntry: true },
  orderBy: { paymentCompletedAt: "asc" },
});

const now = new Date();
const plan: { id: string; doctorId: string; net: number; status: string }[] = [];
const skipped: string[] = [];
/** Paid, cancelled, and never refunded — the doctor-cancel bug's leftovers. */
const strandedPayments: { id: string; amountPaise: number }[] = [];

for (const appointment of paid) {
  if (appointment.earningEntry) {
    skipped.push(`${appointment.id}: already has an entry`);
    continue;
  }

  // Refunded money went back to the patient; it was never the doctor's, so
  // there is nothing to record rather than something to void.
  if (appointment.refundStatus === "completed" || appointment.refundStatus === "pending") {
    skipped.push(`${appointment.id}: refunded`);
    continue;
  }

  if (appointment.status === "cancelled") {
    // Money the platform is still holding for a visit that never happened.
    // Not the doctor's to be paid, and not silently ignorable either.
    strandedPayments.push({ id: appointment.id, amountPaise: appointment.paymentAmountPaise ?? 0 });
    skipped.push(`${appointment.id}: cancelled but still holding payment — needs a refund, not a credit`);
    continue;
  }

  const capturedAt = appointment.paymentCompletedAt ?? appointment.createdAt;
  const entry = consultationEntry({
    appointmentId: appointment.id,
    doctorId: appointment.doctorId,
    grossPaise: appointment.paymentAmountPaise ?? 0,
    commissionPaise: appointment.commissionAmountPaise ?? 0,
    now: capturedAt,
    holdDays,
  });

  // A payment captured weeks ago has already served its hold — promote it
  // here rather than making the doctor wait another cycle for history.
  const isPayable = entry.availableAt <= now && appointment.status === "completed";
  const status = isPayable ? "payable" : "pending";

  plan.push({ id: appointment.id, doctorId: appointment.doctorId, net: entry.netPaise, status });

  if (apply) {
    await db.earningEntry.create({ data: { ...entry, status } });
  }
}

const totals = plan.reduce(
  (acc, row) => ({ ...acc, [row.status]: (acc[row.status] ?? 0) + row.net }),
  {} as Record<string, number>,
);

console.log(`${apply ? "APPLIED" : "DRY RUN"} — ${paid.length} paid appointment(s) examined\n`);
console.log(`  entries written : ${plan.length}`);
console.log(`  payable         : ${formatPaise(totals.payable ?? 0)}`);
console.log(`  on hold         : ${formatPaise(totals.pending ?? 0)}`);
console.log(`  skipped         : ${skipped.length}`);

if (strandedPayments.length) {
  const total = strandedPayments.reduce((sum, row) => sum + row.amountPaise, 0);
  console.log(`\n  ⚠ ${strandedPayments.length} cancelled appointment(s) still holding ${formatPaise(total)} of patient money.`);
  console.log(`    These predate the doctor-cancel refund fix. Refund them; do not pay them out.`);
  for (const row of strandedPayments) console.log(`      ${row.id}  ${formatPaise(row.amountPaise)}`);
}

if (!apply && plan.length) console.log(`\nRe-run with --apply to write these ${plan.length} entries.`);

// Reconciliation: what the ledger says the platform owes, against what the
// appointment rows themselves say was captured minus commission. A mismatch
// means the backfill's rules and the source data disagree.
if (apply) {
  const entries = await db.earningEntry.findMany({ where: { type: "consultation" } });
  const ledgerNet = entries.reduce((sum, entry) => sum + entry.netPaise, 0);
  const sourceNet = paid
    .filter((appointment) => entries.some((entry) => entry.appointmentId === appointment.id))
    .reduce((sum, a) => sum + (a.paymentAmountPaise ?? 0) - (a.commissionAmountPaise ?? 0), 0);
  console.log(`\nreconciliation: ledger ${formatPaise(ledgerNet)} vs appointments ${formatPaise(sourceNet)} — ${ledgerNet === sourceNet ? "MATCH" : "MISMATCH"}`);
  if (ledgerNet !== sourceNet) process.exitCode = 1;
}

await db.$disconnect();
