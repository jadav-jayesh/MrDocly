import { z } from "zod";
import { requiredInt } from "@/lib/validation/fields";
import { SPECIALTY_OPTIONS } from "@/lib/validation/auth";

export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export const DAY_LABELS: Record<(typeof DAYS)[number], string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

const sessionSchema = z.object({
  start: z.string().regex(/^\d{2}:\d{2}$/).default("09:00"),
  end: z.string().regex(/^\d{2}:\d{2}$/).default("17:00"),
  // How many patients can be booked into the SAME start time within this
  // session — 1 is the traditional one-slot-one-patient model; higher
  // values let a doctor tell several patients to arrive at once and see
  // them in order (a real clinic pattern), see src/lib/slots.ts.
  maxPatients: z.coerce.number().int().min(1).max(50).default(1),
});

/** "09:30" -> 570, for comparing two HH:MM strings as minutes-of-day. */
function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

const dayAvailabilitySchema = z
  .object({
    enabled: z.boolean(),
    sessions: z.array(sessionSchema).default([]),
  })
  .superRefine((day, ctx) => {
    // Two sessions the same day can't share any time — a slot at 10:00 can't
    // belong to two different sessions with two different maxPatients at
    // once (src/lib/slots.ts has no way to pick which one "wins"). Checked
    // pairwise by start time, not just exact duplicates, so a genuinely
    // overlapping (not just identical) pair is caught too.
    const indexed = day.sessions.map((s, index) => ({ ...s, index })).sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
    for (let i = 1; i < indexed.length; i++) {
      const prev = indexed[i - 1]!;
      const curr = indexed[i]!;
      if (toMinutes(curr.start) < toMinutes(prev.end)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Overlaps with ${prev.start}–${prev.end}`,
          path: ["sessions", curr.index, "start"],
        });
      }
    }
  });

export type Session = z.infer<typeof sessionSchema>;
export type DayAvailability = z.infer<typeof dayAvailabilitySchema>;

/**
 * Reads the `Doctor.availability` / `DoctorAvailabilityOverride.sessionsJson`
 * JSON in whichever shape it's actually stored in — the old one-session-per-
 * day `{enabled,start,end}` (every doctor saved before multi-session
 * shipped) or the current `{enabled,sessions:[...]}` — and always returns
 * the current shape. Lets old rows keep working exactly as before (a single
 * 1-patient-per-slot session) until the doctor next saves their profile,
 * instead of a hard cutover that would silently zero out their hours.
 */
export function normalizeDayAvailability(raw: unknown): DayAvailability {
  if (!raw || typeof raw !== "object") return { enabled: false, sessions: [] };
  const r = raw as Record<string, unknown>;
  const enabled = Boolean(r.enabled);

  if (Array.isArray(r.sessions)) {
    const sessions = r.sessions
      .filter((s): s is Record<string, unknown> => !!s && typeof s === "object")
      .map((s) => ({
        start: typeof s.start === "string" ? s.start : "09:00",
        end: typeof s.end === "string" ? s.end : "17:00",
        maxPatients: typeof s.maxPatients === "number" && s.maxPatients >= 1 ? Math.floor(s.maxPatients) : 1,
      }));
    return { enabled, sessions };
  }

  // Old shape: a single {start,end} directly on the day, no sessions array.
  if (typeof r.start === "string" && typeof r.end === "string") {
    return { enabled, sessions: [{ start: r.start, end: r.end, maxPatients: 1 }] };
  }

  return { enabled, sessions: [] };
}

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  specialty: z.enum(SPECIALTY_OPTIONS),
  qualification: z.string().trim().min(2),
  registrationNumber: z.string().trim().min(3),
  city: z.string().trim().min(2),
  clinicName: z.string().trim().max(160).optional().default(""),
  yearsExperience: requiredInt({ max: 70, message: "Enter your years of experience" }),
  consultationFee: requiredInt({ max: 1_000_000, message: "Enter your consultation fee" }),
  languages: z.array(z.string()).default([]),
  about: z.string().trim().max(2000).optional().default(""),
  availability: z.object(
    Object.fromEntries(DAYS.map((d) => [d, dayAvailabilitySchema])) as Record<
      (typeof DAYS)[number],
      typeof dayAvailabilitySchema
    >,
  ),
});
/**
 * The same profile, plus the login email — the admin-only variant, used by
 * `adminUpdateDoctorProfileAction`.
 *
 * Email is an extension rather than a field on `profileSchema` itself because
 * that schema also backs the doctor's own Practice Profile form, and a doctor
 * changing the address they sign in with is a different decision from an admin
 * correcting it on their behalf.
 */
export const adminDoctorProfileSchema = profileSchema.extend({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
});
export type AdminDoctorProfileInput = z.input<typeof adminDoctorProfileSchema>;

// `z.input`, not `z.infer` — see the matching note in
// `src/lib/validation/consultation.ts`; the `.default()` fields here
// (clinicName, about, languages, the per-day start/end times) create the
// same input-vs-output split, and react-hook-form needs the input side.
export type ProfileInput = z.input<typeof profileSchema>;

export const LANGUAGE_OPTIONS = ["English", "Hindi", "Gujarati", "Marathi", "Tamil", "Telugu", "Bengali"];
