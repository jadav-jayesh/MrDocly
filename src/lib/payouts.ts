/**
 * Earnings-ledger arithmetic and row shapes.
 *
 * Pure, like src/lib/commission.ts and for the same reason: money rules are
 * the part worth testing without a database in the way, and the admin UI
 * renders balances client-side too. Everything here is PAISE — `Appointment.fee`
 * is rupees and must never reach this module.
 */

export const ENTRY_TYPES = ["consultation", "refund_reversal", "adjustment"] as const;
export type EntryType = (typeof ENTRY_TYPES)[number];

export const ENTRY_STATUSES = ["pending", "payable", "paid", "void"] as const;
export type EntryStatus = (typeof ENTRY_STATUSES)[number];

export type LedgerEntry = {
  netPaise: number;
  status: string;
};

/** Adds `days` whole days to `from`, the hold window's only arithmetic. */
export function availableAtFrom(from: Date, holdDays: number): Date {
  const days = Number.isFinite(holdDays) ? Math.max(0, Math.trunc(holdDays)) : 0;
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
}

/**
 * The ledger row a captured payment produces. `commissionPaise` comes from
 * the snapshot already stamped on the appointment — never recomputed here,
 * or a later rate change would silently rewrite what a settled visit earned.
 *
 * Net is clamped at zero: a commission somehow exceeding the payment must not
 * turn a consultation into a debt the doctor owes.
 */
export function consultationEntry(input: {
  appointmentId: string;
  doctorId: string;
  grossPaise: number;
  commissionPaise: number;
  now: Date;
  holdDays: number;
}) {
  const grossPaise = Math.max(0, Math.round(input.grossPaise));
  const commissionPaise = Math.min(Math.max(0, Math.round(input.commissionPaise)), grossPaise);

  return {
    appointmentId: input.appointmentId,
    doctorId: input.doctorId,
    type: "consultation" satisfies EntryType,
    grossPaise,
    commissionPaise,
    netPaise: grossPaise - commissionPaise,
    status: "pending" satisfies EntryStatus,
    availableAt: availableAtFrom(input.now, input.holdDays),
  };
}

/**
 * The clawback row for a refund on money the doctor has ALREADY been paid.
 * Every amount is the original negated, so the pair sums to zero, and it's
 * `payable` immediately — there is nothing left to wait for, and the sooner
 * it lands the sooner it nets off against the next cycle.
 *
 * `appointmentId` is deliberately null even though it describes one: that
 * column is unique and still held by the original entry, which stays exactly
 * as it was. A settled payout is never edited after the fact.
 */
export function reversalEntry(input: {
  doctorId: string;
  original: { grossPaise: number; commissionPaise: number; netPaise: number };
  note: string;
}) {
  return {
    appointmentId: null,
    doctorId: input.doctorId,
    type: "refund_reversal" satisfies EntryType,
    grossPaise: -input.original.grossPaise,
    commissionPaise: -input.original.commissionPaise,
    netPaise: -input.original.netPaise,
    status: "payable" satisfies EntryStatus,
    availableAt: new Date(0),
    note: input.note,
  };
}

/** Sum of a given status, in paise. Signed — reversals pull a balance down, and can take it negative. */
export function sumByStatus(entries: LedgerEntry[], status: EntryStatus): number {
  return entries.reduce((total, entry) => (entry.status === status ? total + entry.netPaise : total), 0);
}

export type Balances = {
  /** Ready to go out in the next payout. Can be negative while a clawback is outstanding. */
  payablePaise: number;
  /** Captured, but the hold hasn't elapsed or the visit isn't finished. */
  onHoldPaise: number;
  lifetimePaidPaise: number;
};

export function balancesFrom(entries: LedgerEntry[]): Balances {
  return {
    payablePaise: sumByStatus(entries, "payable"),
    onHoldPaise: sumByStatus(entries, "pending"),
    lifetimePaidPaise: sumByStatus(entries, "paid"),
  };
}

/**
 * Whether a balance can actually be sent. Both guards matter: a payout below
 * the floor costs more in transfer fees than it moves, and a non-positive one
 * means the doctor currently owes the platform (an outstanding clawback),
 * which a transfer can't settle.
 */
export function canCreatePayout(payablePaise: number, minPayoutPaise: number): boolean {
  return payablePaise > 0 && payablePaise >= minPayoutPaise;
}

/** Totals for a Payout row, summed from the entries it locks. */
export function payoutTotals(entries: { grossPaise: number; commissionPaise: number; netPaise: number }[]) {
  return entries.reduce(
    (totals, entry) => ({
      grossPaise: totals.grossPaise + entry.grossPaise,
      commissionPaise: totals.commissionPaise + entry.commissionPaise,
      netPaise: totals.netPaise + entry.netPaise,
    }),
    { grossPaise: 0, commissionPaise: 0, netPaise: 0 },
  );
}

/** `50000` -> `"₹500"`, `50050` -> `"₹500.50"`. Negative amounts keep the sign outside the symbol: `-₹500`. */
export function formatPaise(paise: number): string {
  const sign = paise < 0 ? "-" : "";
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const remainder = abs % 100;
  const formatted = rupees.toLocaleString("en-IN");
  return remainder === 0 ? `${sign}₹${formatted}` : `${sign}₹${formatted}.${String(remainder).padStart(2, "0")}`;
}
