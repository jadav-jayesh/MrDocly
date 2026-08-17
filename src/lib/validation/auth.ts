import { z } from "zod";
import { requiredInt } from "@/lib/validation/fields";

/**
 * Shared between the client form (react-hook-form's zodResolver) and the
 * Server Action (re-validated there unconditionally) — client-side
 * validation is a UX nicety, never the actual boundary. A request can
 * always skip the browser entirely.
 */
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});
export type LoginInput = z.infer<typeof loginSchema>;

/** Shared strength rule — registration and change-password both enforce this, at the same server-side boundary. */
export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters")
  .regex(/[a-z]/, "Include a lowercase letter")
  .regex(/[A-Z]/, "Include an uppercase letter")
  .regex(/[0-9]/, "Include a number");

const SPECIALTIES = [
  "Cardiology",
  "Dermatology",
  "Dentist",
  "Neurology",
  "Orthopedics",
  "ENT",
  "Psychiatry",
  "Gynecology",
  "Pediatrics",
  "General Physician",
] as const;

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name").max(120),
    email: z.string().trim().toLowerCase().email("Enter a valid email address"),
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Re-enter your password"),
    specialty: z.enum(SPECIALTIES, { errorMap: () => ({ message: "Choose a specialty" }) }),
    qualification: z.string().trim().min(2, "Enter your qualification"),
    registrationNumber: z.string().trim().min(3, "Enter your registration number"),
    city: z.string().trim().min(2, "Enter your city"),
    yearsExperience: requiredInt({ max: 70, message: "Enter your years of experience" }),
    consultationFee: requiredInt({ max: 1_000_000, message: "Enter your consultation fee" }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });
/** `z.input`, not `z.infer`: the numeric fields accept the string a form
 *  control produces and parse to a number, so this is the shape react-hook-form
 *  actually holds. */
export type RegisterInput = z.input<typeof registerSchema>;

export const SPECIALTY_OPTIONS = SPECIALTIES;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "Re-enter your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "New password must be different from your current one",
    path: ["newPassword"],
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
