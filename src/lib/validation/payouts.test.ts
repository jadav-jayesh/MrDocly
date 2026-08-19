import { describe, expect, it } from "vitest";
import { describePayoutAccount, maskAccountNumber, payoutAccountSchema } from "@/lib/validation/payouts";

const BANK = {
  method: "bank",
  accountHolderName: "Asha Rao",
  accountNumber: "12345678901",
  confirmAccountNumber: "12345678901",
  ifsc: "HDFC0001234",
};
const UPI = { method: "upi", accountHolderName: "Asha Rao", upiVpa: "asha@okhdfcbank" };

describe("payoutAccountSchema", () => {
  it("accepts a complete bank account", () => {
    expect(payoutAccountSchema.safeParse(BANK).success).toBe(true);
  });

  it("rejects a bank account missing the details that make a transfer possible", () => {
    // The bug this guards: a row where every field is optional, so "bank"
    // means nothing and the transfer fails at the bank instead of at the form.
    const result = payoutAccountSchema.safeParse({ ...BANK, accountNumber: "", confirmAccountNumber: "", ifsc: "" });
    expect(result.success).toBe(false);
    const paths = result.success ? [] : result.error.issues.map((issue) => issue.path[0]);
    expect(paths).toContain("accountNumber");
    expect(paths).toContain("ifsc");
  });

  it("rejects a malformed IFSC, where a typo sends money nowhere", () => {
    expect(payoutAccountSchema.safeParse({ ...BANK, ifsc: "HDFC1234567" }).success).toBe(false);
    expect(payoutAccountSchema.safeParse({ ...BANK, ifsc: "hdfc0001234" }).success).toBe(true); // uppercased first
  });

  it("accepts a UPI account without any bank fields", () => {
    expect(payoutAccountSchema.safeParse(UPI).success).toBe(true);
  });

  it("rejects a UPI id that isn't one", () => {
    expect(payoutAccountSchema.safeParse({ ...UPI, upiVpa: "asha" }).success).toBe(false);
  });

  it("rejects a bank account whose two account-number entries disagree", () => {
    // The check that catches what no regex can: 50100123456780 is a perfectly
    // valid account number that happens to belong to a stranger.
    const result = payoutAccountSchema.safeParse({ ...BANK, confirmAccountNumber: "12345678900" });
    expect(result.success).toBe(false);
    const paths = result.success ? [] : result.error.issues.map((issue) => issue.path[0]);
    expect(paths).toContain("confirmAccountNumber");
  });

  it("never asks a UPI account to confirm an account number it doesn't have", () => {
    expect(payoutAccountSchema.safeParse({ ...UPI, confirmAccountNumber: "" }).success).toBe(true);
  });

  it("doesn't demand bank fields from a UPI account, or the reverse", () => {
    expect(payoutAccountSchema.safeParse({ ...UPI, accountNumber: "", ifsc: "" }).success).toBe(true);
    expect(payoutAccountSchema.safeParse({ ...BANK, upiVpa: "" }).success).toBe(true);
  });
});

describe("maskAccountNumber", () => {
  it("shows only the last 4, so a full number never lands on a screen that didn't ask", () => {
    expect(maskAccountNumber("12345678901")).toBe("•••• 8901");
    expect(maskAccountNumber(null)).toBe("—");
  });
});

describe("describePayoutAccount", () => {
  it("describes each method the way its owner would recognise it", () => {
    expect(describePayoutAccount({ method: "bank", accountNumber: "12345678901", ifsc: "HDFC0001234", upiVpa: null })).toBe(
      "•••• 8901 · HDFC0001234",
    );
    expect(describePayoutAccount({ method: "upi", accountNumber: null, ifsc: null, upiVpa: "asha@okhdfcbank" })).toBe(
      "asha@okhdfcbank",
    );
    expect(describePayoutAccount(null)).toBe("No payout account");
  });
});
