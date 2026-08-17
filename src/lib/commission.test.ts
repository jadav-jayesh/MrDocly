import { describe, expect, it } from "vitest";
import { commissionPaise, formatCommissionPercent, resolveCommission } from "@/lib/commission";

describe("resolveCommission", () => {
  it("inherits the global default when the doctor has no override", () => {
    expect(resolveCommission(null, 10)).toEqual({ percent: 10, source: "default" });
    expect(resolveCommission(undefined, 10)).toEqual({ percent: 10, source: "default" });
  });

  it("prefers the doctor's own override over the default", () => {
    expect(resolveCommission(8, 10)).toEqual({ percent: 8, source: "override" });
    expect(resolveCommission(12, 10)).toEqual({ percent: 12, source: "override" });
  });

  it("treats a 0% override as a real override, not as 'unset'", () => {
    // The bug this guards: `doctorPercent || defaultPercent` would quietly
    // bill a zero-commission doctor at the platform default.
    expect(resolveCommission(0, 10)).toEqual({ percent: 0, source: "override" });
  });

  it("charges nothing at all while the platform switch is off", () => {
    // Launch-phase "free for doctors" mode. Beats setting the default to 0
    // because it also cancels per-doctor overrides — the bug this guards is a
    // doctor on a negotiated 12% still being billed after commission was
    // globally turned off.
    expect(resolveCommission(null, 10, false)).toEqual({ percent: 0, source: "disabled" });
    expect(resolveCommission(12, 10, false)).toEqual({ percent: 0, source: "disabled" });
  });

  it("restores the configured rates when the switch goes back on", () => {
    expect(resolveCommission(12, 10, true)).toEqual({ percent: 12, source: "override" });
    expect(resolveCommission(null, 10, true)).toEqual({ percent: 10, source: "default" });
  });

  it("covers the brief's worked example", () => {
    const globalDefault = 10;
    expect(resolveCommission(8, globalDefault).percent).toBe(8); // Doctor A, override
    expect(resolveCommission(12, globalDefault).percent).toBe(12); // Doctor B, override
    expect(resolveCommission(null, globalDefault).percent).toBe(10); // Doctor C, inherits
  });
});

describe("commissionPaise", () => {
  it("takes the given percent of the captured amount", () => {
    expect(commissionPaise(80_000, 10)).toBe(8_000); // ₹800 at 10% -> ₹80
    expect(commissionPaise(80_000, 8)).toBe(6_400);
  });

  it("rounds to whole paise rather than carrying a fraction", () => {
    expect(commissionPaise(33_333, 8.5)).toBe(Math.round((33_333 * 8.5) / 100));
    expect(Number.isInteger(commissionPaise(33_333, 8.5))).toBe(true);
  });

  it("never returns a negative cut or more than the amount itself", () => {
    expect(commissionPaise(80_000, -5)).toBe(0);
    expect(commissionPaise(80_000, 500)).toBe(80_000);
  });

  it("returns 0 for a missing or non-positive amount", () => {
    expect(commissionPaise(0, 10)).toBe(0);
    expect(commissionPaise(Number.NaN, 10)).toBe(0);
  });
});

describe("formatCommissionPercent", () => {
  it("drops trailing zeros but keeps real decimals", () => {
    expect(formatCommissionPercent(10)).toBe("10%");
    expect(formatCommissionPercent(8.5)).toBe("8.5%");
    expect(formatCommissionPercent(12.0)).toBe("12%");
  });
});
