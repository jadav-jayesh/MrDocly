import { describe, expect, it } from "vitest";
import {
  accountNumbersAgree,
  buildVerificationSignals,
  ifscBankCode,
  matchHolderName,
  normalizeHolderName,
} from "./payout-verification";

describe("normalizeHolderName", () => {
  it("strips the title every doctor in this system is stored with", () => {
    // Doctors are saved as "Dr. Chetan Shah"; no bank account is held in that
    // name, so without this every single account would flag as a mismatch.
    expect(normalizeHolderName("Dr. Chetan Shah")).toBe("chetan shah");
    expect(normalizeHolderName("DR CHETAN SHAH")).toBe("chetan shah");
  });

  it("collapses punctuation and spacing differences", () => {
    expect(normalizeHolderName("  CHETAN   R. SHAH ")).toBe("chetan r shah");
  });
});

describe("matchHolderName", () => {
  it("accepts the same name written differently", () => {
    expect(matchHolderName("Chetan Shah", "Dr. Chetan Shah").verdict).toBe("exact");
    expect(matchHolderName("CHETAN SHAH", "Dr. Chetan Shah").verdict).toBe("exact");
  });

  it("accepts a reordered name — surname-first is a bank convention, not a red flag", () => {
    expect(matchHolderName("Shah Chetan", "Dr. Chetan Shah").verdict).toBe("close");
  });

  it("accepts a middle name the registration omits", () => {
    // Denominator is the smaller set, so extra information isn't penalised.
    expect(matchHolderName("Chetan Rajesh Shah", "Dr. Chetan Shah").verdict).toBe("close");
  });

  it("flags a half-match rather than passing or failing it outright", () => {
    const result = matchHolderName("Chetan Patel", "Dr. Chetan Shah");
    expect(result.verdict).toBe("partial");
    expect(result.score).toBeLessThan(1);
  });

  it("rejects an unrelated name", () => {
    expect(matchHolderName("Rakesh Kumar", "Dr. Chetan Shah").verdict).toBe("mismatch");
  });

  it("does not crash or pass on empty input", () => {
    expect(matchHolderName("", "Dr. Chetan Shah").verdict).toBe("mismatch");
    expect(matchHolderName("Chetan Shah", "").verdict).toBe("mismatch");
    expect(matchHolderName("Dr.", "Dr. Chetan Shah").verdict).toBe("mismatch");
  });
});

describe("accountNumbersAgree", () => {
  it("catches the single-digit typo that regex validation cannot", () => {
    // Both are valid per ^\d{6,20}$ — only the second entry reveals the error.
    expect(accountNumbersAgree("50100123456789", "50100123456780")).toBe(false);
  });

  it("ignores surrounding whitespace", () => {
    expect(accountNumbersAgree(" 50100123456789 ", "50100123456789")).toBe(true);
  });

  it("never treats two empties as agreement", () => {
    expect(accountNumbersAgree("", "")).toBe(false);
  });
});

describe("ifscBankCode", () => {
  it("extracts the bank code from a well-formed IFSC", () => {
    expect(ifscBankCode("HDFC0001234")).toBe("HDFC");
    expect(ifscBankCode(" hdfc0001234 ")).toBe("HDFC");
  });

  it("returns null for anything malformed", () => {
    expect(ifscBankCode("HDFC1001234")).toBeNull(); // 5th char must be 0
    expect(ifscBankCode("HDF0001234")).toBeNull();
    expect(ifscBankCode("")).toBeNull();
  });
});

describe("buildVerificationSignals", () => {
  const base = {
    method: "bank",
    accountHolderName: "Chetan Shah",
    registeredName: "Dr. Chetan Shah",
    ifsc: "HDFC0001234",
    bank: { bank: "HDFC Bank", branch: "Andheri West", city: "Mumbai" },
  };

  it("passes a matching name against a resolved branch", () => {
    const signals = buildVerificationSignals(base);
    expect(signals.find((s) => s.label === "Account holder name")?.state).toBe("pass");
    expect(signals.find((s) => s.label.startsWith("IFSC"))?.state).toBe("pass");
  });

  it("reports an unresolved IFSC as unknown, never as a failure", () => {
    // The directory being unreachable says nothing about the IFSC's validity;
    // marking it "fail" would push admins to reject good accounts.
    const signals = buildVerificationSignals({ ...base, bank: null });
    expect(signals.find((s) => s.label.startsWith("IFSC"))?.state).toBe("unknown");
  });

  it("always states that ownership is unproven", () => {
    // The honesty guard: nothing in Tier 1 proves the doctor owns the account,
    // and an admin who thinks otherwise is worse off than one who knows.
    const ownership = buildVerificationSignals(base).find((s) => s.label === "Ownership proven");
    expect(ownership?.state).toBe("unknown");
    expect(ownership?.detail).toMatch(/penny-drop/);
  });

  it("omits the IFSC check for a UPI account", () => {
    const signals = buildVerificationSignals({ ...base, method: "upi", ifsc: null, bank: null });
    expect(signals.some((s) => s.label.startsWith("IFSC"))).toBe(false);
  });

  it("fails the name check when the account belongs to someone else", () => {
    const signals = buildVerificationSignals({ ...base, accountHolderName: "Rakesh Kumar" });
    expect(signals.find((s) => s.label === "Account holder name")?.state).toBe("fail");
  });
});
