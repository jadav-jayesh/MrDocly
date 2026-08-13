import { describe, expect, it } from "vitest";
import { nextAvailableSlot } from "@/lib/availability";

/**
 * Every case pins an explicit `now`, so these assert the calendar logic
 * rather than whatever day the suite happens to run on. 2026-08-13 is a
 * Thursday; the dates below are chosen off that anchor.
 */

const WEEKDAYS_10_TO_6 = JSON.stringify({
  mon: { enabled: true, start: "10:00", end: "18:00" },
  tue: { enabled: true, start: "10:00", end: "18:00" },
  wed: { enabled: true, start: "10:00", end: "18:00" },
  thu: { enabled: true, start: "10:00", end: "18:00" },
  fri: { enabled: true, start: "10:00", end: "18:00" },
  sat: { enabled: false, start: "09:00", end: "17:00" },
  sun: { enabled: false, start: "09:00", end: "17:00" },
});

/** Local-time constructor — the helper works in the server's timezone. */
function at(year: number, month: number, day: number, hours: number, minutes: number): Date {
  return new Date(year, month - 1, day, hours, minutes, 0, 0);
}

describe("nextAvailableSlot", () => {
  it("offers a slot later today when the doctor is currently open", () => {
    const slot = nextAvailableSlot(WEEKDAYS_10_TO_6, at(2026, 8, 13, 14, 5));
    // 14:05 + 30min lead = 14:35, rounded up to the 30-minute grid.
    expect(slot?.label).toBe("Today, 3:00 PM");
  });

  it("opens at the start of the day when asked before opening time", () => {
    const slot = nextAvailableSlot(WEEKDAYS_10_TO_6, at(2026, 8, 13, 6, 40));
    expect(slot?.label).toBe("Today, 10:00 AM");
  });

  it("rolls to tomorrow once the remaining window is inside the lead time", () => {
    // 17:45 + 30min lead lands past the 18:00 close, so today is spent even
    // though the clinic is technically still open at the moment of the call.
    const slot = nextAvailableSlot(WEEKDAYS_10_TO_6, at(2026, 8, 13, 17, 45));
    expect(slot?.label).toBe("Tomorrow, 10:00 AM");
  });

  it("names the weekday when the next opening is further out than tomorrow", () => {
    // Friday evening: Saturday and Sunday are disabled, so the next opening
    // is Monday — which must not be labelled "Tomorrow".
    const slot = nextAvailableSlot(WEEKDAYS_10_TO_6, at(2026, 8, 14, 19, 0));
    expect(slot?.label).toBe("Monday, 10:00 AM");
  });

  it("returns null when no day is enabled", () => {
    const closed = JSON.stringify({ mon: { enabled: false, start: "10:00", end: "18:00" } });
    expect(nextAvailableSlot(closed, at(2026, 8, 13, 9, 0))).toBeNull();
  });

  it("returns null rather than throwing on an unset or malformed column", () => {
    expect(nextAvailableSlot("{}", at(2026, 8, 13, 9, 0))).toBeNull();
    expect(nextAvailableSlot("not json", at(2026, 8, 13, 9, 0))).toBeNull();
    expect(nextAvailableSlot("[]", at(2026, 8, 13, 9, 0))).toBeNull();
  });

  it("skips a day whose hours are inverted or unparseable", () => {
    const broken = JSON.stringify({
      thu: { enabled: true, start: "18:00", end: "10:00" },
      fri: { enabled: true, start: "99:99", end: "18:00" },
      sat: { enabled: true, start: "11:00", end: "16:00" },
    });
    const slot = nextAvailableSlot(broken, at(2026, 8, 13, 9, 0));
    expect(slot?.label).toBe("Saturday, 11:00 AM");
  });

  it("emits an ISO timestamp alongside the pre-rendered label", () => {
    const slot = nextAvailableSlot(WEEKDAYS_10_TO_6, at(2026, 8, 13, 6, 40));
    expect(new Date(slot!.at)).toEqual(at(2026, 8, 13, 10, 0));
  });
});
