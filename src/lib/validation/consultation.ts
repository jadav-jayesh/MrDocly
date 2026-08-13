import { z } from "zod";

export const prescriptionItemSchema = z.object({
  drug: z.string().trim().min(1, "Drug name is required"),
  dosage: z.string().trim().min(1, "Dosage is required"),
  frequency: z.string().trim().min(1, "Frequency is required"),
  durationDays: z.coerce.number().int().min(1).max(365),
  notes: z.string().trim().optional().default(""),
});
export type PrescriptionItem = z.input<typeof prescriptionItemSchema>;

export const consultationSchema = z.object({
  subjective: z.string().trim().max(4000).optional().default(""),
  objective: z.string().trim().max(4000).optional().default(""),
  assessment: z.string().trim().max(4000).optional().default(""),
  plan: z.string().trim().max(4000).optional().default(""),
  doctorNotes: z.string().trim().max(4000).optional().default(""),
  prescription: z.array(prescriptionItemSchema).default([]),
  consultationSummary: z.string().trim().max(4000).optional().default(""),
});
// `z.input`, not `z.infer` (which resolves to the *output* type): fields
// with `.default()` are optional on input and required on output, and
// react-hook-form's `useForm<T>` needs the input shape — what a field can
// legally hold before validation fills the default in — or its own types
// and the zodResolver's fight each other exactly the way they did here
// before this was `z.input`.
export type ConsultationInput = z.input<typeof consultationSchema>;
