import { describe, expect, it } from "vitest";
import {
  availableAtFrom,
  balancesFrom,
  canCreatePayout,
  consultationEntry,
  formatPaise,
  payoutTotals,
  reversalEntry,
  sumByStatus,
} from "@/lib/payouts";

const NOW = new Date("2026-03-03T09:00:00.000Z");

describe("consultationEntry", () => {
  it("nets the stamped commission off the captured amount", () => {
    const entry = consultationEntry({
      appointmentId: "apt-1",
      doctorId: "doc-1",
      grossPaise: 50_000,
      commissionPaise: 5_000,
      now: NOW,
      holdDays: 3,
    });

    expect(entry).toMatchObject({
      type: "consultation",
      grossPaise: 50_000,
      commissionPaise: 5_000,
      netPaise: 45_000,
      status: "pending",
    });
  });

  it("credits the whole fee while the commission switch is off", () => {
    // Launch-phase free mode stamps a real 0% on the appointment, so the
    // doctor is owed every paisa the patient paid.
    const entry = consultationEntry({
      appointmentId: "apt-1",
      doctorId: "doc-1",
      grossPaise: 50_000,
      commissionPaise: 0,
      now: NOW,
      holdDays: 3,
    });
    expect(entry.netPaise).toBe(50_000);
  });

  it("starts on hold, clearing after payoutHoldDays", () => {
    const entry = consultationEntry({
      appointmentId: "apt-1",
      doctorId: "doc-1",
      grossPaise: 50_000,
      commissionPaise: 0,
      now: NOW,
      holdDays: 3,
    });
    expect(entry.status).toBe("pending");
    expect(entry.availableAt.toISOString()).toBe("2026-03-06T09:00:00.000Z");
  });

  it("never turns a visit into a debt, whatever the commission says", () => {
    const entry = consultationEntry({
      appointmentId: "apt-1",
      doctorId: "doc-1",
      grossPaise: 50_000,
      commissionPaise: 80_000, // impossible, but must not produce a negative credit
      now: NOW,
      holdDays: 3,
    });
    expect(entry.commissionPaise).toBe(50_000);
    expect(entry.netPaise).toBe(0);
  });
});

describe("availableAtFrom", () => {
  it("treats a nonsense hold as no hold rather than a date in 1970", () => {
    expect(availableAtFrom(NOW, Number.NaN).toISOString()).toBe(NOW.toISOString());
    expect(availableAtFrom(NOW, -5).toISOString()).toBe(NOW.toISOString());
  });
});

describe("reversalEntry", () => {
  it("negates every amount, so the pair sums to zero", () => {
    const original = { grossPaise: 50_000, commissionPaise: 5_000, netPaise: 45_000 };
    const reversal = reversalEntry({ doctorId: "doc-1", original, note: "Refund of apt-1" });

    expect(reversal).toMatchObject({
      type: "refund_reversal",
      grossPaise: -50_000,
      commissionPaise: -5_000,
      netPaise: -45_000,
    });
    expect(original.netPaise + reversal.netPaise).toBe(0);
  });

  it("is payable immediately and claims no appointment of its own", () => {
    const reversal = reversalEntry({
      doctorId: "doc-1",
      original: { grossPaise: 50_000, commissionPaise: 0, netPaise: 50_000 },
      note: "Refund of apt-1",
    });
    // Nothing left to wait for, and appointmentId is unique — still held by
    // the settled entry this reverses, which is never edited.
    expect(reversal.status).toBe("payable");
    expect(reversal.appointmentId).toBeNull();
  });
});

describe("balancesFrom", () => {
  const entries = [
    { netPaise: 50_000, status: "payable" },
    { netPaise: 50_000, status: "payable" },
    { netPaise: 50_000, status: "pending" },
    { netPaise: 50_000, status: "void" }, // refunded before payout — counts nowhere
    { netPaise: 45_000, status: "paid" },
  ];

  it("splits payable from on-hold and never counts a voided entry", () => {
    expect(balancesFrom(entries)).toEqual({
      payablePaise: 100_000,
      onHoldPaise: 50_000,
      lifetimePaidPaise: 45_000,
    });
  });

  it("lets an outstanding clawback pull the payable balance negative", () => {
    const withClawback = [...entries, { netPaise: -150_000, status: "payable" }];
    expect(balancesFrom(withClawback).payablePaise).toBe(-50_000);
  });
});

describe("canCreatePayout", () => {
  it("holds a balance under the floor back for the next run", () => {
    expect(canCreatePayout(30_000, 50_000)).toBe(false);
    expect(canCreatePayout(50_000, 50_000)).toBe(true);
  });

  it("refuses a zero or negative balance outright", () => {
    // Negative means the doctor owes the platform — a transfer can't settle that.
    expect(canCreatePayout(0, 0)).toBe(false);
    expect(canCreatePayout(-50_000, 0)).toBe(false);
  });
});

describe("payoutTotals", () => {
  it("sums the entries it locks, clawbacks included", () => {
    expect(
      payoutTotals([
        { grossPaise: 50_000, commissionPaise: 5_000, netPaise: 45_000 },
        { grossPaise: 50_000, commissionPaise: 5_000, netPaise: 45_000 },
        { grossPaise: -50_000, commissionPaise: -5_000, netPaise: -45_000 },
      ]),
    ).toEqual({ grossPaise: 50_000, commissionPaise: 5_000, netPaise: 45_000 });
  });
});

describe("sumByStatus", () => {
  it("ignores every other status", () => {
    expect(sumByStatus([{ netPaise: 100, status: "paid" }, { netPaise: 900, status: "payable" }], "paid")).toBe(100);
  });
});

describe("formatPaise", () => {
  it("drops the paise part when it's zero", () => {
    expect(formatPaise(50_000)).toBe("₹500");
    expect(formatPaise(0)).toBe("₹0");
  });

  it("keeps real paise and groups rupees the Indian way", () => {
    expect(formatPaise(50_050)).toBe("₹500.50");
    expect(formatPaise(1_50_00_000)).toBe("₹1,50,000");
  });

  it("puts the sign outside the symbol on a clawback", () => {
    expect(formatPaise(-45_000)).toBe("-₹450");
  });
});
