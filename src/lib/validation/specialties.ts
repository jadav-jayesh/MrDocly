import { z } from "zod";

/**
 * A specialty name as an admin types it.
 *
 * Not `specialtyField` from fields.ts: that one validates a name a doctor is
 * being *assigned*, and its job is to be lenient about what the catalogue
 * happens to contain. This one is the catalogue's own gate, so it can be
 * stricter about shape.
 */
const nameField = z
  .string()
  .trim()
  .min(2, "Enter a specialty name")
  .max(80, "Keep it under 80 characters")
  // Doctor.specialty stores this string and the WhatsApp Flow shows it as a
  // list-item title; a newline or a stray tab would render as a broken row
  // in three places and be invisible in the input that produced it.
  .regex(/^[^\n\r\t]+$/, "Use a single line of text");

/**
 * Symptom keywords, one per line — the shape a textarea produces.
 *
 * Accepts an array as well as a string, and that is not defensiveness: this
 * schema runs twice on every submit. react-hook-form's resolver parses the
 * textarea's string into an array, hands the form that array, and the client
 * posts it — so the Server Action's own `safeParse` receives the OUTPUT of
 * the first parse, not the input. A string-only field rejects its own output
 * with "Expected string, received array", and the admin sees it under a
 * textarea that looks perfectly fine.
 *
 * Lowercased on the way in because matching lowercases the patient's text: a
 * keyword stored as "Chest Pain" would simply never fire, and nothing on the
 * admin screen would show why.
 */
const keywordsField = z
  .union([z.string(), z.array(z.string())])
  .default("")
  .transform((raw) => (Array.isArray(raw) ? raw : raw.split(/[\n,]/)))
  .transform((list) =>
    Array.from(new Set(list.map((keyword) => keyword.trim().toLowerCase()).filter(Boolean))),
  )
  .pipe(z.array(z.string().max(60, "Keep each keyword under 60 characters")).max(40, "40 keywords is plenty"));

export const createSpecialtySchema = z.object({
  name: nameField,
  keywords: keywordsField,
});
/**
 * `z.input` is what react-hook-form holds (the textarea's raw string);
 * `z.output` is what the action receives (a parsed keyword array). They
 * differ here, so both are exported and useForm is given all three generics
 * — same split as `requiredInt` elsewhere.
 */
export type CreateSpecialtyInput = z.input<typeof createSpecialtySchema>;
export type CreateSpecialtyOutput = z.output<typeof createSpecialtySchema>;

export const updateSpecialtySchema = z.object({
  id: z.string().min(1),
  name: nameField,
  keywords: keywordsField,
  sortOrder: z.coerce.number().int().min(0).max(999),
});
export type UpdateSpecialtyInput = z.input<typeof updateSpecialtySchema>;
export type UpdateSpecialtyOutput = z.output<typeof updateSpecialtySchema>;
