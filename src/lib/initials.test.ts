import { describe, expect, it } from "vitest";
import { initials } from "./initials";

describe("initials", () => {
  it("takes the first and last initial", () => {
    expect(initials("Ops Admin")).toBe("OA");
  });

  it("strips the honorific so doctors don't all collapse to D-something", () => {
    expect(initials("Dr. Chetan Shah")).toBe("CS");
    expect(initials("Dr Neha Verma")).toBe("NV");
  });

  it("skips middle names rather than truncating to three letters", () => {
    expect(initials("Priya Rajesh Nair")).toBe("PN");
  });

  it("falls back to the first two letters of a single-word name", () => {
    expect(initials("Madonna")).toBe("MA");
  });

  it("handles a one-character name without padding or crashing", () => {
    expect(initials("X")).toBe("X");
  });

  it("tolerates extra whitespace", () => {
    expect(initials("  Asha   Mehta  ")).toBe("AM");
  });

  it("returns a placeholder rather than an empty avatar when nothing is left", () => {
    expect(initials("")).toBe("?");
    expect(initials("Dr.")).toBe("?");
    expect(initials("   ")).toBe("?");
  });

  it("does not strip a real name that merely starts with those letters", () => {
    // "Drew" starts with "Dr" but isn't the honorific — the \b guard is what
    // keeps this from rendering as "EB".
    expect(initials("Drew Barrymore")).toBe("DB");
  });
});
