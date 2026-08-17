import { describe, expect, it } from "vitest";
import {
  bookingDeepLink,
  bookingMessage,
  doctorTag,
  normalizeWaNumber,
  parseDoctorTag,
} from "./whatsapp-link";

describe("normalizeWaNumber", () => {
  it("strips everything wa.me won't accept", () => {
    expect(normalizeWaNumber("+91 98765 43210")).toBe("919876543210");
    expect(normalizeWaNumber("091-98765-43210")).toBe("0919876543210");
  });

  it("leaves an already-clean number alone", () => {
    expect(normalizeWaNumber("919876543210")).toBe("919876543210");
  });
});

describe("doctorTag / parseDoctorTag", () => {
  it("round-trips a cuid", () => {
    const id = "clx9k2p7q0000abcd1234efgh";
    expect(parseDoctorTag(doctorTag(id))).toBe(id);
  });

  it("finds the tag inside the full prefilled message", () => {
    const message = bookingMessage("Dr. Chetan Shah", "doc-123");
    expect(parseDoctorTag(message)).toBe("doc-123");
  });

  it("returns null for an ordinary message with no tag", () => {
    expect(parseDoctorTag("hi i want to book")).toBeNull();
    expect(parseDoctorTag("")).toBeNull();
  });

  it("ignores a malformed tag rather than half-matching it", () => {
    expect(parseDoctorTag("[ref:]")).toBeNull();
    expect(parseDoctorTag("ref:abc")).toBeNull();
  });
});

describe("bookingMessage", () => {
  it("leads with words a patient can read, not a bare id", () => {
    const message = bookingMessage("Dr. Chetan Shah", "doc-123");
    expect(message.startsWith("Hi MrDocly")).toBe(true);
    expect(message).toContain("Dr. Chetan Shah");
  });
});

describe("bookingDeepLink", () => {
  const doctor = { doctorName: "Dr. Chetan Shah", doctorId: "doc-123" };

  it("builds a wa.me link with the message percent-encoded", () => {
    const link = bookingDeepLink({ bookingWhatsapp: "+91 98765 43210", ...doctor });
    expect(link).toContain("https://wa.me/919876543210?text=");
    // Spaces and brackets must be encoded or the link breaks on scan.
    expect(link).not.toContain(" ");
    expect(link).toContain("%5Bref%3Adoc-123%5D");
  });

  it("round-trips through URL parsing back to the original message", () => {
    const link = bookingDeepLink({ bookingWhatsapp: "919876543210", ...doctor })!;
    const text = new URL(link).searchParams.get("text")!;
    expect(text).toBe(bookingMessage(doctor.doctorName, doctor.doctorId));
    expect(parseDoctorTag(text)).toBe("doc-123");
  });

  it("returns null for the unconfigured placeholder rather than a link that fails on scan", () => {
    // The schema default, i.e. "an admin hasn't filled this in yet".
    expect(bookingDeepLink({ bookingWhatsapp: "", ...doctor })).toBeNull();
    expect(bookingDeepLink({ bookingWhatsapp: "+91", ...doctor })).toBeNull();
    expect(bookingDeepLink({ bookingWhatsapp: "not a number", ...doctor })).toBeNull();
  });
});
