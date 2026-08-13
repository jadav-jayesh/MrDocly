import { z } from "zod";

export const rejectDoctorSchema = z.object({
  doctorId: z.string().min(1),
  reason: z
    .string()
    .trim()
    .min(10, "Give a specific reason (at least 10 characters) — the doctor sees this exact text."),
});
export type RejectDoctorInput = z.infer<typeof rejectDoctorSchema>;
