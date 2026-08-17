/**
 * Demo earnings for the seeded doctor, so the payout screens have something
 * to act on without a real PhonePe capture behind every row.
 *
 *   npx tsx scripts/seed-earnings-demo.mts            # write demo rows
 *   npx tsx scripts/seed-earnings-demo.mts --clean    # remove them again
 *
 * DEV ONLY. Distinct from scripts/backfill-earnings.mts, which derives entries
 * from payments that really happened; this invents both halves.
 *
 * Every row it writes is tagged with MARKER_PHONE, so a re-run replaces its
 * own previous output and touches nothing else in the database — including
 * the appointments the seed script and your own manual testing created.
 *
 * The spread is deliberate: three payable entries to create a payout from,
 * one still inside its hold window, and one voided by a refund. A single
 * payable row would leave the hold column and the refund path untested.
 */
import { PrismaClient } from "@prisma/client";
import { consultationEntry, formatPaise } from "../src/lib/payouts";

const DOCTOR_EMAIL = "doctor@mrdocly.test";
/** Not a real number. The tag that makes this script's rows identifiable. */
const MARKER_PHONE = "910000000001";
const DAY_MS = 24 * 60 * 60 * 1000;

const db = new PrismaClient();
const clean = process.argv.includes("--clean");

const doctor = await db.doctor.findFirstOrThrow({
  where: { user: { email: DOCTOR_EMAIL } },
  include: { user: true },
});

// Entries go first: EarningEntry.appointmentId has no cascade, so deleting the
// appointments out from under them would orphan the ledger rows.
const previous = await db.appointment.findMany({
  where: { doctorId: doctor.id, patientPhone: MARKER_PHONE },
  select: { id: true },
});
if (previous.length) {
  const ids = previous.map((row) => row.id);
  const { count: entriesRemoved } = await db.earningEntry.deleteMany({ where: { appointmentId: { in: ids } } });
  await db.appointment.deleteMany({ where: { id: { in: ids } } });
  console.log(`removed ${previous.length} previous demo appointment(s), ${entriesRemoved} ledger row(s)`);
}

if (clean) {
  await db.doctorPayoutAccount.deleteMany({ where: { doctorId: doctor.id } });
  console.log("removed the demo payout account");
  console.log("clean complete");
  await db.$disconnect();
  process.exit(0);
}

const now = new Date();

/** `daysAgo` drives both the visit date and, for payable rows, a hold that has already elapsed. */
const ROWS = [
  { patient: "Ledger Demo — Rohan Kale", feePaise: 60_000, daysAgo: 12, outcome: "payable" },
  { patient: "Ledger Demo — Sneha Rao", feePaise: 80_000, daysAgo: 9, outcome: "payable" },
  { patient: "Ledger Demo — Imtiaz Khan", feePaise: 50_000, daysAgo: 6, outcome: "payable" },
  { patient: "Ledger Demo — Farah Sheikh", feePaise: 60_000, daysAgo: 0, outcome: "on-hold" },
  { patient: "Ledger Demo — Vikram Joshi", feePaise: 60_000, daysAgo: 20, outcome: "void" },
] as const;

// The rate the doctor is actually on, so these rows agree with what the
// commission engine would have stamped at capture time.
const settings = await db.platformSettings.findUnique({ where: { id: "default" } });
const percent = settings?.commissionEnabled === false
  ? 0
  : (doctor.commissionPercent ?? settings?.defaultCommissionPercent ?? 10);

let token = 900;
const written: { patient: string; status: string; net: number }[] = [];

for (const row of ROWS) {
  const visitedAt = new Date(now.getTime() - row.daysAgo * DAY_MS);
  const commissionAmountPaise = Math.round((row.feePaise * percent) / 100);
  const refunded = row.outcome === "void";

  const appointment = await db.appointment.create({
    data: {
      doctorId: doctor.id,
      patientName: row.patient,
      patientPhone: MARKER_PHONE,
      tokenNumber: token++,
      scheduledFor: visitedAt,
      fee: Math.round(row.feePaise / 100),
      // Completed on every row, including the voided one: promoteDueEntries
      // reads the appointment, not the entry, and only promotes visits that
      // actually happened.
      status: "completed",
      paymentStatus: "paid",
      paymentAmountPaise: row.feePaise,
      paymentCompletedAt: visitedAt,
      commissionPercent: percent,
      commissionAmountPaise,
      ...(refunded ? { refundStatus: "completed", refundCompletedAt: visitedAt } : {}),
    },
  });

  const base = consultationEntry({
    appointmentId: appointment.id,
    doctorId: doctor.id,
    grossPaise: row.feePaise,
    commissionPaise: commissionAmountPaise,
    now: visitedAt,
    holdDays: 0,
  });

  // `on-hold` overrides availableAt rather than passing a holdDays: the point
  // is a row that is still held regardless of what the setting currently says,
  // so the On hold column has something in it.
  const entry =
    row.outcome === "payable"
      ? { ...base, status: "payable" as const }
      : row.outcome === "on-hold"
        ? { ...base, status: "pending" as const, availableAt: new Date(now.getTime() + 2 * DAY_MS) }
        : { ...base, status: "void" as const, note: "Refunded before payout" };

  await db.earningEntry.create({ data: entry });
  written.push({ patient: row.patient, status: entry.status, net: entry.netPaise });
}

// Left unverified on purpose — verifying it is an admin action worth clicking
// through rather than a state to wake up in. Create payout stays blocked until
// you do, which is the guard doing its job.
await db.doctorPayoutAccount.upsert({
  where: { doctorId: doctor.id },
  update: { status: "unverified" },
  create: {
    doctorId: doctor.id,
    method: "bank",
    accountHolderName: doctor.user.name,
    accountNumber: "000111222333",
    ifsc: "HDFC0000123",
    status: "unverified",
  },
});

const sum = (status: string) =>
  written.filter((row) => row.status === status).reduce((total, row) => total + row.net, 0);

console.log(`\nseeded ${written.length} ledger row(s) for ${doctor.user.name} at ${percent}% commission\n`);
for (const row of written) console.log(`  ${row.status.padEnd(8)} ${formatPaise(row.net).padStart(10)}  ${row.patient}`);
console.log(`\n  payable : ${formatPaise(sum("payable"))}   <- Create payout acts on this`);
console.log(`  on hold : ${formatPaise(sum("pending"))}`);
console.log(`  void    : ${formatPaise(sum("void"))}   (refunded, excluded from both)`);
console.log(`\n  payout account: unverified — verify it in /admin/payouts before creating a payout`);
console.log(`  undo: npx tsx scripts/seed-earnings-demo.mts --clean\n`);

await db.$disconnect();
