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
  // The friendly opener the patient sees when they scan the QR. The [ref:id]
  // tag still travels along (parseDoctorTag recovers it) so the doctor stays
  // preselected — the name is kept in the signature for callers/future copy.
  void doctorName;
  return `Hi MrDocly 👋 Let's book my appointment! ${doctorTag(doctorId)}`;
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

/**
 * Do two hand-entered phone numbers refer to the same line?
 *
 * Compares digits only, because the same number legitimately arrives in a
 * dozen shapes: Meta returns "+91 75740 64208", an admin might type
 * "917574064208", "+91-75740-64208", or "07574064208".
 *
 * That last one is why this compares suffixes rather than requiring equality.
 * A national-format number carries a trunk prefix ("0") that the country code
 * replaces, so "07574064208" and "917574064208" are the same line written two
 * ways. Requiring exact equality would reject a correct number and send an
 * admin hunting for a bug that isn't there — the failure this whole check
 * exists to prevent, just pointed the other way.
 *
 * The 8-digit floor keeps that leniency from turning into a false match:
 * without it, two short numbers sharing a few trailing digits would compare
 * equal.
 */
/**
 * Whether a configured WhatsApp number is real enough to publish a link to.
 *
 * `PlatformSettings.supportWhatsapp` ships as `+910000000000`, and a deploy
 * that never changed it must not have that placeholder rendered as a support
 * channel — a wa.me link to a number nobody owns is worse than showing only
 * the email, because it looks like a working option.
 *
 * Rejects anything too short to be a real MSISDN, and anything whose digits
 * are all the same — which is every placeholder anyone writes by hand.
 */
export function isUsableWaNumber(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const digits = normalizeWaNumber(raw);
  if (digits.length < 10) return false;
  // Country code aside, a subscriber number of one repeated digit is nobody.
  return !/^(\d)\1+$/.test(digits.slice(2));
}

export function isSameWaNumber(a: string, b: string): boolean {
  // The trunk prefix REPLACES the country code rather than sitting in front
  // of it — "07574064208" and "+917574064208" share the subscriber digits
  // "7574064208" and nothing else — so it has to come off before the suffix
  // comparison, not be compared through.
  const left = normalizeWaNumber(a).replace(/^0+/, "");
  const right = normalizeWaNumber(b).replace(/^0+/, "");
  if (left.length < 8 || right.length < 8) return false;
  const shorter = left.length <= right.length ? left : right;
  const longer = left.length <= right.length ? right : left;
  return longer.endsWith(shorter);
}
