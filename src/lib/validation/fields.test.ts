import { describe, expect, it } from "vitest";
import { requiredInt } from "./fields";

const fee = requiredInt({ max: 1_000_000, message: "Enter your consultation fee" });
const years = requiredInt({ max: 70, message: "Enter your years of experience" });

describe("requiredInt", () => {
  it("rejects an empty string instead of coercing it to zero", () => {
    // The bug this exists for: Number("") === 0, and 0 passes .min(0), so a
    // blank fee validated silently and a doctor could register charging ₹0.
    const result = fee.safeParse("");
    expect(result.success).toBe(false);
    expect(result.success === false && result.error.issues[0]?.message).toBe("Enter your consultation fee");
  });

  it("rejects whitespace-only input", () => {
    expect(fee.safeParse("   ").success).toBe(false);
  });

  it("rejects undefined and null", () => {
    expect(fee.safeParse(undefined).success).toBe(false);
    expect(fee.safeParse(null).success).toBe(false);
  });

  it("still accepts a real zero when it is typed", () => {
    // Zero is a legitimate value — a free consultation, or a brand-new
    // doctor with no years yet. Only BLANK is rejected.
    expect(fee.parse("0")).toBe(0);
    expect(years.parse(0)).toBe(0);
  });

  it("accepts a numeric string from a form control", () => {
    expect(fee.parse("500")).toBe(500);
  });

  it("accepts a real number", () => {
    expect(fee.parse(500)).toBe(500);
  });

  it("rejects non-numeric text", () => {
    expect(fee.safeParse("abc").success).toBe(false);
  });

  it("rejects a fractional value", () => {
    expect(fee.safeParse("12.5").success).toBe(false);
  });

  it("enforces the maximum", () => {
    expect(years.safeParse(71).success).toBe(false);
    expect(years.parse(70)).toBe(70);
  });

  it("rejects negatives", () => {
    expect(years.safeParse(-1).success).toBe(false);
  });
});
