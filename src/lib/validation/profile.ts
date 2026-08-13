import { z } from "zod";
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

const dayAvailabilitySchema = z.object({
  enabled: z.boolean(),
  start: z.string().regex(/^\d{2}:\d{2}$/).default("09:00"),
  end: z.string().regex(/^\d{2}:\d{2}$/).default("17:00"),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  specialty: z.enum(SPECIALTY_OPTIONS),
  qualification: z.string().trim().min(2),
  registrationNumber: z.string().trim().min(3),
  city: z.string().trim().min(2),
  clinicName: z.string().trim().max(160).optional().default(""),
  yearsExperience: z.coerce.number().int().min(0).max(70),
  consultationFee: z.coerce.number().int().min(0).max(1_000_000),
  languages: z.array(z.string()).default([]),
  about: z.string().trim().max(2000).optional().default(""),
  availability: z.object(
    Object.fromEntries(DAYS.map((d) => [d, dayAvailabilitySchema])) as Record<
      (typeof DAYS)[number],
      typeof dayAvailabilitySchema
    >,
  ),
});
// `z.input`, not `z.infer` — see the matching note in
// `src/lib/validation/consultation.ts`; the `.default()` fields here
// (clinicName, about, languages, the per-day start/end times) create the
// same input-vs-output split, and react-hook-form needs the input side.
export type ProfileInput = z.input<typeof profileSchema>;

export const LANGUAGE_OPTIONS = ["English", "Hindi", "Gujarati", "Marathi", "Tamil", "Telugu", "Bengali"];
