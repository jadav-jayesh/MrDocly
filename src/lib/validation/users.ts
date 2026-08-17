import { z } from "zod";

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

/** An admin editing their own account. Name and email are all an admin has. */
export const adminProfileSchema = z.object({
  name: nameField,
  email: emailField,
});
export type AdminProfileInput = z.infer<typeof adminProfileSchema>;
