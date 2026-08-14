import { z } from "zod";

export const platformSettingsSchema = z.object({
  supportEmail: z.string().trim().toLowerCase().email("Enter a valid email address"),
  // Loose on purpose — a wa.me link works with any digits-only number, and
  // support staff paste numbers in every format under the sun ("+91 98765
  // 43210", "091-98765-43210"); reject only obviously-not-a-phone-number
  // input rather than enforcing one specific format.
  supportWhatsapp: z
    .string()
    .trim()
    .regex(/^\+?[\d\s-]{7,20}$/, "Enter a valid phone number, with country code"),
});
export type PlatformSettingsInput = z.infer<typeof platformSettingsSchema>;
