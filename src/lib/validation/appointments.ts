import { z } from "zod";

/**
 * A patient who walked into the clinic without booking — typed in by the
 * doctor (or their desk), not by the WhatsApp Flow.
 *
 * Phone is REQUIRED even though nobody messaged us: it is the patient
 * identity in this product (patients have no accounts — see the Appointment
 * model), so a walk-in without one would share a history with every other
 * walk-in that skipped the field, and could never be sent a confirmation or
 * a post-visit review request.
 */
export const walkInSchema = z.object({
  patientName: z.string().trim().min(2, "Enter the patient's name").max(80, "Name is too long"),
  // Same leniency as the platform's own number field: people write "+91 98765
  // 43210", "098765 43210", "9876543210". Digits are counted after stripping
  // punctuation so the message stays about the number, not the formatting.
  patientPhone: z
    .string()
    .trim()
    .min(1, "Enter a phone number")
    .refine((raw) => {
      const digits = raw.replace(/\D/g, "");
      return digits.length >= 10 && digits.length <= 15;
    }, "Enter a valid phone number"),
  // Optional, and blank stays `undefined` rather than becoming `null`: the
  // parsed output has to stay assignable to the form's input type, or
  // zodResolver and useForm disagree about this field's type.
  patientAge: z
    .union([z.string(), z.number()])
    .optional()
    .transform((value) => (value === "" || value == null ? undefined : Number(value)))
    .refine(
      (value) => value === undefined || (Number.isInteger(value) && value >= 0 && value <= 120),
      "Enter an age between 0 and 120",
    ),
  patientGender: z.enum(["Male", "Female", "Other"]).optional().or(z.literal("")),
  chiefComplaint: z.string().trim().max(200, "Keep it under 200 characters").optional(),
});

export type WalkInInput = z.input<typeof walkInSchema>;
