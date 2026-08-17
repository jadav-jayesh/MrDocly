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
  // The number patients message to book — the one behind
  // WHATSAPP_PHONE_NUMBER_ID. Separate from supportWhatsapp above: that one is
  // the admin line a locked-out doctor calls, and pointing patients at it would
  // put booking traffic in the support inbox. Doctors' booking QR codes encode
  // this, so a wrong value here is printed onto paper.
  // Empty is a legitimate value here, unlike supportWhatsapp: the column
  // defaults to "" precisely so an unconfigured booking number is
  // distinguishable from a configured one, and doctors' QR cards show a
  // "not available yet" notice instead of encoding a placeholder.
  //
  // Requiring it made every OTHER setting unsavable until it was filled in —
  // and silently, since react-hook-form blocks the submit before the action
  // runs, so no error toast ever appeared.
  bookingWhatsapp: z
    .union([
      z.literal(""),
      z.string().trim().regex(/^\+?[\d\s-]{7,20}$/, "Enter a valid phone number, with country code"),
    ]),
  // Master switch. Kept alongside the rate rather than folded into it so the
  // configured rate survives being switched off (see PlatformSettings).
  commissionEnabled: z.boolean(),
  defaultCommissionPercent: commissionPercentSchema,
  // Days a captured payment waits before it can be paid out. Must cover
  // PhonePe's own settlement to the platform bank — a shorter hold means
  // paying doctors out of float.
  payoutHoldDays: z.coerce.number().int().min(0, "Can't be negative").max(30, "30 days is the practical maximum"),
  // Entered in rupees, stored in paise — every other money value in the
  // payout system is paise, and mixing the two units is how ₹500 becomes ₹5.
  minPayoutRupees: z.coerce.number().int().min(0, "Can't be negative").max(100_000),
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
