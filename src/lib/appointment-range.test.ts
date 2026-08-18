import { describe, it, expect } from "vitest";
import {
  resolveAppointmentRange,
  appointmentRangeBounds,
  appointmentSortDirection,
  isFutureDay,
} from "./appointment-range";

// A Wednesday afternoon, so "today" is unambiguous and the week window can be
// checked without month-boundary noise.
const NOW = new Date(2026, 7, 19, 14, 30, 0);

describe("resolveAppointmentRange", () => {
  it("defaults to today for a missing or unknown value", () => {
    expect(resolveAppointmentRange(undefined)).toBe("today");
    expect(resolveAppointmentRange("last-tuesday")).toBe("today");
  });

  it("keeps a value it recognises", () => {
    expect(resolveAppointmentRange("upcoming")).toBe("upcoming");
  });
});

describe("appointmentRangeBounds", () => {
  it("covers the whole of today, including appointments later this evening", () => {
    const { gte, lt } = appointmentRangeBounds("today", NOW);
    expect(gte).toEqual(new Date(2026, 7, 19, 0, 0, 0, 0));
    expect(lt).toEqual(new Date(2026, 7, 20, 0, 0, 0, 0));
    // The bug this guards: bounding on `now` instead of the day would hide
    // every appointment already past this afternoon.
    expect(gte!.getTime()).toBeLessThan(NOW.getTime());
  });

  it("gives tomorrow its own day, not 24 hours from now", () => {
    const { gte, lt } = appointmentRangeBounds("tomorrow", NOW);
    expect(gte).toEqual(new Date(2026, 7, 20, 0, 0, 0, 0));
    expect(lt).toEqual(new Date(2026, 7, 21, 0, 0, 0, 0));
  });

  it("spans seven days from the start of today", () => {
    const { gte, lt } = appointmentRangeBounds("week", NOW);
    expect(gte).toEqual(new Date(2026, 7, 19, 0, 0, 0, 0));
    expect(lt).toEqual(new Date(2026, 7, 26, 0, 0, 0, 0));
  });

  it("leaves upcoming open-ended and past open-started", () => {
    expect(appointmentRangeBounds("upcoming", NOW)).toEqual({ gte: new Date(2026, 7, 19) });
    expect(appointmentRangeBounds("past", NOW)).toEqual({ lt: new Date(2026, 7, 19) });
  });

  it("constrains nothing for all", () => {
    expect(appointmentRangeBounds("all", NOW)).toEqual({});
  });

  it("crosses a month boundary without rolling the wrong way", () => {
    const monthEnd = new Date(2026, 7, 31, 9, 0, 0);
    expect(appointmentRangeBounds("tomorrow", monthEnd).gte).toEqual(new Date(2026, 8, 1));
  });
});

describe("appointmentSortDirection", () => {
  it("reads history newest-first and the future next-up-first", () => {
    expect(appointmentSortDirection("past")).toBe("desc");
    expect(appointmentSortDirection("all")).toBe("desc");
    expect(appointmentSortDirection("today")).toBe("asc");
    expect(appointmentSortDirection("upcoming")).toBe("asc");
  });
});

describe("isFutureDay", () => {
  it("is false for earlier today, even hours before now", () => {
    expect(isFutureDay(new Date(2026, 7, 19, 8, 0), NOW)).toBe(false);
  });

  it("is false for later today — the doctor may start an early arrival", () => {
    expect(isFutureDay(new Date(2026, 7, 19, 23, 59), NOW)).toBe(false);
  });

  it("is true from midnight tomorrow onwards", () => {
    expect(isFutureDay(new Date(2026, 7, 20, 0, 1), NOW)).toBe(true);
    expect(isFutureDay(new Date(2026, 8, 1, 9, 0), NOW)).toBe(true);
  });

  it("is false for past days", () => {
    expect(isFutureDay(new Date(2026, 7, 12, 9, 0), NOW)).toBe(false);
  });
});
