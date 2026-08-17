/**
 * The wa.me deep link a patient follows to book with a specific doctor.
 *
 * Pure, like src/lib/commission.ts and for the same reason: this decides what
 * a printed QR code points at, and a printed code cannot be corrected later.
 *
 * There is ONE WhatsApp business number for the whole platform (Meta issues a
 * single WHATSAPP_PHONE_NUMBER_ID), so the doctor cannot be identified by
 * which number is dialled. It has to travel in the prefilled message instead,
 * which is what `DOCTOR_TAG_PATTERN` below is for.
 */

/**
 * Machine-readable doctor marker in the prefilled text.
 *
 * Deliberately appended after human-readable words rather than sent alone: the
 * patient sees this message in their own chat before they send it, and a bare
 * ID reads like a scam. It stays parseable regardless, because the id charset
 * (cuid) has no spaces.
 */
export function doctorTag(doctorId: string): string {
  return `[ref:${doctorId}]`;
}

const DOCTOR_TAG_PATTERN = /\[ref:([A-Za-z0-9_-]+)\]/;

/** Recovers the doctor id from an inbound message, or null if there isn't one. */
export function parseDoctorTag(text: string): string | null {
  return DOCTOR_TAG_PATTERN.exec(text)?.[1] ?? null;
}

/**
 * Digits only, no leading `+` — wa.me rejects punctuation, and admins paste
 * numbers in every format ("+91 98765 43210", "091-98765-43210").
 */
export function normalizeWaNumber(raw: string): string {
  return raw.replace(/\D/g, "");
}

export function bookingMessage(doctorName: string, doctorId: string): string {
  return `Hi MrDocly, I'd like to book an appointment with ${doctorName}. ${doctorTag(doctorId)}`;
}

/**
 * Returns null rather than a broken link when the platform's booking number
 * hasn't been configured yet — a QR that silently encodes `wa.me/` and fails
 * on scan is worse than no QR, and the caller shows a "set this up" notice
 * instead.
 */
export function bookingDeepLink(input: {
  bookingWhatsapp: string;
  doctorName: string;
  doctorId: string;
}): string | null {
  const number = normalizeWaNumber(input.bookingWhatsapp);
  // Shortest real E.164 subscriber numbers are ~8 digits; anything under that
  // is a placeholder or a typo, not a number worth printing onto a poster.
  if (number.length < 8) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(bookingMessage(input.doctorName, input.doctorId))}`;
}
