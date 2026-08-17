import { z } from "zod";
import { SPECIALTY_OPTIONS } from "@/lib/validation/auth";
import { requiredInt } from "@/lib/validation/fields";

/**
 * Shared between the client forms (react-hook-form's zodResolver) and the
 * Server Actions, which re-validate unconditionally — client-side
 * validation is a UX nicety, never the boundary.
 */

const nameField = z.string().trim().min(2, "Enter a full name").max(120);
const emailField = z.string().trim().toLowerCase().email("Enter a valid email address");

/**
 * Creating a second admin. No password field on purpose: the invite issues
 * a generated temp password the inviting admin passes on out-of-band, the
 * same mechanism `adminResetPasswordAction` already uses. An admin typing a
 * password *for* someone else means that password exists in two heads and
 * probably a chat log.
 */
export const inviteAdminSchema = z.object({
  name: nameField,
  email: emailField,
});
export type InviteAdminInput = z.infer<typeof inviteAdminSchema>;

/**
 * An admin onboarding a doctor directly, for the doctor who is signed up over
 * a phone call rather than through /register.
 *
 * The professional fields match `registerSchema`'s — same columns, same rules,
 * so an admin-created doctor is indistinguishable from a self-registered one
 * afterwards. Password is omitted for the same reason as `inviteAdminSchema`:
 * a generated temp password beats an admin choosing one on someone's behalf.
 */
export const addDoctorSchema = z.object({
  name: nameField,
  email: emailField,
  specialty: z.enum(SPECIALTY_OPTIONS, { errorMap: () => ({ message: "Choose a specialty" }) }),
  qualification: z.string().trim().min(2, "Enter a qualification"),
  registrationNumber: z.string().trim().min(3, "Enter a registration number"),
  city: z.string().trim().min(2, "Enter a city"),
  yearsExperience: requiredInt({ max: 70, message: "Enter their years of experience" }),
  consultationFee: requiredInt({ max: 1_000_000, message: "Enter their consultation fee" }),
});
export type AddDoctorInput = z.input<typeof addDoctorSchema>;

/** An admin editing their own account. Name and email are all an admin has. */
export const adminProfileSchema = z.object({
  name: nameField,
  email: emailField,
});
export type AdminProfileInput = z.infer<typeof adminProfileSchema>;
