import { describe, expect, it } from "vitest";
import {
  isSameWaNumber,
  isUsableWaNumber,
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
  it("leads with words a patient can read, then carries the doctor ref", () => {
    const message = bookingMessage("Dr. Chetan Shah", "doc-123");
    expect(message.startsWith("Hi MrDocly")).toBe(true);
    expect(message).toContain("[ref:doc-123]");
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

describe("isSameWaNumber", () => {
  it("ignores the punctuation admins actually type", () => {
    expect(isSameWaNumber("+91 75740 64208", "917574064208")).toBe(true);
    expect(isSameWaNumber("+91-75740-64208", "+91 75740 64208")).toBe(true);
    expect(isSameWaNumber("  917574064208  ", "917574064208")).toBe(true);
  });

  it("treats a national-format number as the same line", () => {
    // "0" trunk prefix in place of the country code — the same phone, and
    // rejecting it would send an admin hunting a bug that isn't there.
    expect(isSameWaNumber("07574064208", "+91 75740 64208")).toBe(true);
  });

  it("rejects a genuinely different number", () => {
    expect(isSameWaNumber("+91 98765 43210", "+91 75740 64208")).toBe(false);
  });

  it("refuses to match on too few digits, either side", () => {
    // Without the floor, any two numbers sharing a short tail would pass.
    expect(isSameWaNumber("4208", "917574064208")).toBe(false);
    expect(isSameWaNumber("917574064208", "4208")).toBe(false);
    expect(isSameWaNumber("", "917574064208")).toBe(false);
  });

  it("is order-independent", () => {
    expect(isSameWaNumber("07574064208", "917574064208")).toBe(
      isSameWaNumber("917574064208", "07574064208"),
    );
  });
});

describe("isUsableWaNumber", () => {
  it("accepts a real number", () => {
    expect(isUsableWaNumber("+91 75740 64208")).toBe(true);
    expect(isUsableWaNumber("919876543210")).toBe(true);
  });

  it("rejects the placeholder PlatformSettings ships with", () => {
    // The whole point: a deploy that never set a support line must show the
    // email alone, not a wa.me link to a number nobody owns.
    expect(isUsableWaNumber("+910000000000")).toBe(false);
  });

  it("rejects hand-written filler and anything too short", () => {
    expect(isUsableWaNumber("+91 99999 99999")).toBe(false);
    expect(isUsableWaNumber("12345")).toBe(false);
    expect(isUsableWaNumber("")).toBe(false);
    expect(isUsableWaNumber(null)).toBe(false);
  });
});
