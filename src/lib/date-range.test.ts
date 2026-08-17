import { describe, expect, it } from "vitest";
import { dateRangeBounds, hasDateRange, parseDateInput } from "./date-range";

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

describe("parseDateInput", () => {
  it("parses a well-formed date in local time", () => {
    const date = parseDateInput("2026-08-17")!;
    expect(iso(date)).toBe("2026-08-17");
    expect(date.getHours()).toBe(0);
  });

  it("ignores empty and malformed input rather than guessing", () => {
    expect(parseDateInput(undefined)).toBeNull();
    expect(parseDateInput("")).toBeNull();
    expect(parseDateInput("17-08-2026")).toBeNull();
    expect(parseDateInput("2026-8-7")).toBeNull();
    expect(parseDateInput("banana")).toBeNull();
  });

  it("rejects impossible dates instead of rolling them forward", () => {
    // new Date(2026, 1, 31) silently becomes 3 March — a filter meaning a
    // different date than the one typed is worse than one that ignores it.
    expect(parseDateInput("2026-02-31")).toBeNull();
    expect(parseDateInput("2026-13-01")).toBeNull();
    expect(parseDateInput("2026-00-10")).toBeNull();
  });

  it("accepts a real leap day", () => {
    expect(iso(parseDateInput("2028-02-29")!)).toBe("2028-02-29");
  });
});

describe("dateRangeBounds", () => {
  it("is unconstrained when neither end is given", () => {
    expect(dateRangeBounds(undefined, undefined)).toEqual({});
    expect(dateRangeBounds("", "")).toEqual({});
  });

  it("uses start-of-day for the from bound", () => {
    const { gte } = dateRangeBounds("2026-08-17", undefined);
    expect(iso(gte!)).toBe("2026-08-17");
    expect(gte!.getHours()).toBe(0);
  });

  it("INCLUDES the whole to-date by ending at the next midnight", () => {
    // The bug this guards: `lte: 2026-08-17T00:00` would exclude everything
    // that happened during the 17th.
    const { lt } = dateRangeBounds(undefined, "2026-08-17");
    expect(iso(lt!)).toBe("2026-08-18");
    expect(lt!.getHours()).toBe(0);
  });

  it("covers a single day when both ends are the same date", () => {
    const { gte, lt } = dateRangeBounds("2026-08-17", "2026-08-17");
    expect(iso(gte!)).toBe("2026-08-17");
    expect(iso(lt!)).toBe("2026-08-18");
    // An event at 23:59:59 on the 17th must fall inside.
    const lateThatDay = new Date(2026, 7, 17, 23, 59, 59);
    expect(lateThatDay >= gte! && lateThatDay < lt!).toBe(true);
  });

  it("rolls the to-bound over a month end", () => {
    expect(iso(dateRangeBounds(undefined, "2026-08-31").lt!)).toBe("2026-09-01");
  });

  it("rolls the to-bound over a year end", () => {
    expect(iso(dateRangeBounds(undefined, "2026-12-31").lt!)).toBe("2027-01-01");
  });

  it("normalises a reversed range rather than returning nothing", () => {
    const { gte, lt } = dateRangeBounds("2026-08-20", "2026-08-10");
    expect(iso(gte!)).toBe("2026-08-10");
    expect(iso(lt!)).toBe("2026-08-21");
  });

  it("ignores a malformed end while honouring the valid one", () => {
    const bounds = dateRangeBounds("2026-08-17", "nonsense");
    expect(iso(bounds.gte!)).toBe("2026-08-17");
    expect(bounds.lt).toBeUndefined();
  });
});

describe("hasDateRange", () => {
  it("is true when either end is a usable date", () => {
    expect(hasDateRange("2026-08-17", undefined)).toBe(true);
    expect(hasDateRange(undefined, "2026-08-17")).toBe(true);
  });

  it("is false when nothing usable was given", () => {
    expect(hasDateRange(undefined, undefined)).toBe(false);
    expect(hasDateRange("", "")).toBe(false);
    expect(hasDateRange("garbage", "")).toBe(false);
  });
});
