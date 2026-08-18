import { describe, expect, it } from "vitest";
import {
  APPOINTMENT_EVENT_TYPES,
  describeAppointmentEvent,
  parseEventDetail,
  type AppointmentEventRecord,
} from "./appointment-events";

function event(overrides: Partial<AppointmentEventRecord> = {}): AppointmentEventRecord {
  return {
    type: "booked",
    actor: "patient",
    detailJson: "{}",
    createdAt: new Date("2026-08-18T09:00:00.000Z"),
    ...overrides,
  };
}

describe("parseEventDetail", () => {
  it("returns an empty object rather than throwing on malformed JSON", () => {
    expect(parseEventDetail("{not json")).toEqual({});
    expect(parseEventDetail("null")).toEqual({});
    expect(parseEventDetail('"a string"')).toEqual({});
  });

  it("reads a well-formed detail blob", () => {
    expect(parseEventDetail('{"amountPaise":45000}')).toEqual({ amountPaise: 45000 });
  });
});

describe("describeAppointmentEvent", () => {
  it("renders every known type without falling through to the raw-type fallback", () => {
    for (const type of APPOINTMENT_EVENT_TYPES) {
      const { title } = describeAppointmentEvent(event({ type }));
      expect(title, `"${type}" has no written description`).not.toBe(type.replace(/_/g, " "));
      expect(title.length).toBeGreaterThan(0);
    }
  });

  it("shows both halves of a reschedule — the whole reason events are stored", () => {
    const { detail } = describeAppointmentEvent(
      event({
        type: "rescheduled",
        detailJson: JSON.stringify({
          fromScheduledFor: "2026-08-20T04:30:00.000Z",
          toScheduledFor: "2026-08-22T09:30:00.000Z",
        }),
      }),
    );
    expect(detail).toContain("→");
    expect(detail).toContain("20 Aug");
    expect(detail).toContain("22 Aug");
  });

  it("degrades to the one time it has when a reschedule is missing its origin", () => {
    const { detail } = describeAppointmentEvent(
      event({ type: "rescheduled", detailJson: JSON.stringify({ toScheduledFor: "2026-08-22T09:30:00.000Z" }) }),
    );
    expect(detail).toContain("22 Aug");
    expect(detail).not.toContain("→");
  });

  it("names the actor on the events where blame matters", () => {
    expect(describeAppointmentEvent(event({ type: "cancelled", actor: "doctor" })).title).toBe(
      "Cancelled by the doctor",
    );
    expect(describeAppointmentEvent(event({ type: "cancelled", actor: "patient" })).title).toBe(
      "Cancelled by the patient",
    );
  });

  it("formats money through the same helper the payout ledger uses", () => {
    const { detail } = describeAppointmentEvent(
      event({ type: "payment_completed", detailJson: JSON.stringify({ amountPaise: 171000 }) }),
    );
    expect(detail).toBe("₹1,710");
  });

  it("marks failures and cancellations as danger so the dot reads red", () => {
    expect(describeAppointmentEvent(event({ type: "payment_failed" })).tone).toBe("danger");
    expect(describeAppointmentEvent(event({ type: "refund_failed" })).tone).toBe("danger");
    expect(describeAppointmentEvent(event({ type: "cancelled" })).tone).toBe("danger");
    expect(describeAppointmentEvent(event({ type: "completed" })).tone).toBe("positive");
  });

  it("stays printable for a type written by a newer deploy", () => {
    const { title, tone } = describeAppointmentEvent(event({ type: "teleconsult_started" }));
    expect(title).toBe("teleconsult started");
    expect(tone).toBe("neutral");
  });

  it("does not invent a detail line when there is nothing to say", () => {
    expect(describeAppointmentEvent(event({ type: "consultation_started" })).detail).toBeNull();
    expect(describeAppointmentEvent(event({ type: "completed" })).detail).toBeNull();
  });
});
