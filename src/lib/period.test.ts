import { describe, expect, it } from "vitest";
import { earningsWindowStart, startOfDay, startOfMonth, startOfWeek } from "./period";

/** Local-time construction, matching what the helpers produce. */
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h, 34, 56, 789);
const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

describe("startOfDay", () => {
  it("strips the time", () => {
    const start = startOfDay(at(2026, 8, 17));
    expect(iso(start)).toBe("2026-08-17");
    expect([start.getHours(), start.getMinutes(), start.getSeconds(), start.getMilliseconds()]).toEqual([0, 0, 0, 0]);
  });
});

describe("startOfWeek", () => {
  it("returns the same day when it is already Monday", () => {
    // 2026-08-17 is a Monday.
    expect(at(2026, 8, 17).getDay()).toBe(1);
    expect(iso(startOfWeek(at(2026, 8, 17)))).toBe("2026-08-17");
  });

  it("walks back to Monday mid-week", () => {
    expect(iso(startOfWeek(at(2026, 8, 20)))).toBe("2026-08-17"); // Thursday
  });

  it("treats Sunday as the END of its week, not the start", () => {
    // 2026-08-23 is a Sunday — the naive `getDay()` version would return that
    // same day and give Sunday a one-day week of its own.
    expect(at(2026, 8, 23).getDay()).toBe(0);
    expect(iso(startOfWeek(at(2026, 8, 23)))).toBe("2026-08-17");
  });

  it("crosses a month boundary backwards", () => {
    // 2026-08-01 is a Saturday; its week began Monday 27 July.
    expect(iso(startOfWeek(at(2026, 8, 1)))).toBe("2026-07-27");
  });

  it("crosses a year boundary backwards", () => {
    // 2027-01-01 is a Friday; its week began Monday 28 December 2026.
    expect(iso(startOfWeek(at(2027, 1, 1)))).toBe("2026-12-28");
  });

  it("is midnight, not the original time of day", () => {
    expect(startOfWeek(at(2026, 8, 20, 23)).getHours()).toBe(0);
  });
});

describe("startOfMonth", () => {
  it("returns the first of the month at midnight", () => {
    const start = startOfMonth(at(2026, 8, 17));
    expect(iso(start)).toBe("2026-08-01");
    expect(start.getHours()).toBe(0);
  });
});

describe("earningsWindowStart", () => {
  it("uses month-start once the month is underway", () => {
    // Mid-August: the week began 17 Aug, well inside the month.
    expect(iso(earningsWindowStart(at(2026, 8, 20)))).toBe("2026-08-01");
  });

  it("reaches back into the previous month when the week started there", () => {
    // Saturday 1 Aug: week began 27 July. Anchoring on 1 Aug would drop
    // Mon–Fri of the current week from the weekly total.
    expect(iso(earningsWindowStart(at(2026, 8, 1)))).toBe("2026-07-27");
  });

  it("uses month-start when the month itself begins on a Monday", () => {
    // 2026-06-01 is a Monday — both boundaries land on the same day.
    expect(at(2026, 6, 1).getDay()).toBe(1);
    expect(iso(earningsWindowStart(at(2026, 6, 1)))).toBe("2026-06-01");
  });

  it("never starts after either boundary it has to cover", () => {
    for (let day = 1; day <= 28; day++) {
      const now = at(2026, 8, day);
      const window = earningsWindowStart(now);
      expect(window.getTime()).toBeLessThanOrEqual(startOfWeek(now).getTime());
      expect(window.getTime()).toBeLessThanOrEqual(startOfMonth(now).getTime());
    }
  });
});
