import { z } from "zod";
import { MAX_COMMISSION_PERCENT } from "@/lib/commission";

/** Shared by the global default and the per-doctor override — one rule, so the two can never drift apart. */
const commissionPercentSchema = z.coerce
  .number({ invalid_type_error: "Enter a number" })
  .min(0, "Commission can't be negative")
  .max(MAX_COMMISSION_PERCENT, `Commission can't exceed ${MAX_COMMISSION_PERCENT}%`)
  // Money splits are quoted to at most two decimals; anything finer is a
  // typo, and silently rounding it would hide that from the admin.
  .refine((v) => Number.isInteger(Math.round(v * 100)) && Math.abs(v * 100 - Math.round(v * 100)) < 1e-9, {
    message: "Use at most 2 decimal places",
  });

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
  // Master switch. Kept alongside the rate rather than folded into it so the
  // configured rate survives being switched off (see PlatformSettings).
  commissionEnabled: z.boolean(),
  defaultCommissionPercent: commissionPercentSchema,
});
export type PlatformSettingsInput = z.input<typeof platformSettingsSchema>;

/**
 * Per-doctor override. An empty string means "clear the override and go back
 * to inheriting the global default" — distinct from 0, which is a real
 * negotiated zero-commission rate.
 */
export const doctorCommissionSchema = z.object({
  doctorId: z.string().min(1),
  commissionPercent: z.union([z.literal(""), commissionPercentSchema]),
});
export type DoctorCommissionInput = z.input<typeof doctorCommissionSchema>;
