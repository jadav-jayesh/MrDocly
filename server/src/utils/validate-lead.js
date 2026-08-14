/**
 * Hand-rolled validation for the one payload this API accepts.
 *
 * A schema library would be fine here; for a single object with seven fields
 * it would also be the largest dependency in the service. What matters is
 * that this is the *only* door — the controller never touches `req.body`
 * directly, so nothing unvalidated reaches the model.
 */

const ROLES = new Set(["doctor", "clinic-admin", "hospital", "patient", "other"]);

// Deliberately permissive: one @, no whitespace, a dot in the domain. Stricter
// regexes reject valid addresses far more often than they catch typos, and the
// real check is whether the follow-up email lands.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// E.164-ish, tolerant of the spaces/dashes/parens people actually type.
const PHONE = /^\+?[\d\s().-]{7,20}$/;

// C0/C1 control characters plus the zero-width marks. Collapsed to spaces
// before trimming, so a field padded with them doesn't pass as non-empty.
const INVISIBLE = /[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g;

const LIMITS = {
  name: 80,
  email: 160,
  phone: 24,
  clinic: 120,
  message: 1000,
  source: 60,
  utm: 120,
};

function clean(value, max) {
  if (typeof value !== "string") return "";
  return value.replace(INVISIBLE, " ").trim().slice(0, max);
}

/**
 * @returns {{ ok: true, value: object } | { ok: false, errors: Record<string,string> }}
 */
export function validateLead(body) {
  const errors = {};
  const input = body && typeof body === "object" ? body : {};

  const name = clean(input.name, LIMITS.name);
  if (name.length < 2) errors.name = "Please enter your full name.";

  const email = clean(input.email, LIMITS.email).toLowerCase();
  if (!email) errors.email = "Please enter your email address.";
  else if (!EMAIL.test(email)) errors.email = "That doesn't look like a valid email address.";

  const phone = clean(input.phone, LIMITS.phone);
  if (phone && !PHONE.test(phone)) errors.phone = "Please enter a valid phone number.";

  const clinic = clean(input.clinic, LIMITS.clinic);
  const message = clean(input.message, LIMITS.message);

  const roleRaw = clean(input.role, 24);
  const role = ROLES.has(roleRaw) ? roleRaw : "other";

  // Honeypot: a field hidden from humans by CSS. Anything in it is a bot.
  // Reported as a generic failure so the trap isn't advertised.
  if (clean(input.website, 200)) {
    return { ok: false, errors: { form: "Submission rejected." } };
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const utm = input.utm && typeof input.utm === "object" ? input.utm : {};

  return {
    ok: true,
    value: {
      name,
      email,
      phone,
      clinic,
      role,
      message,
      source: clean(input.source, LIMITS.source) || "landing",
      utm: {
        source: clean(utm.source, LIMITS.utm),
        medium: clean(utm.medium, LIMITS.utm),
        campaign: clean(utm.campaign, LIMITS.utm),
      },
    },
  };
}
