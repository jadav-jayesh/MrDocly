import { z } from "zod";

/**
 * A whole number that must actually be entered.
 *
 * `z.coerce.number()` alone is a trap for a required field: an empty input
 * arrives as `""`, `Number("")` is `0`, and `0` passes `.min(0)`. So a blank
 * box silently validates as zero — no error, no red border, and on the
 * registration form a doctor could sign up with a ₹0 consultation fee just by
 * skipping the field.
 *
 * The union keeps the INPUT type as `string | number`, which is what a form
 * control actually produces, so `z.input<>` stays usable as the react-hook-form
 * values type. The refine rejects blanks before `.pipe` coerces, so "" can
 * never reach the number rules.
 */
export function requiredInt(options: {
  max: number;
  /** Shown when the field is left blank. */
  message: string;
  min?: number;
}) {
  const { max, message, min = 0 } = options;
  return z
    .union([z.string(), z.number()])
    .refine((value) => !(typeof value === "string" && value.trim() === ""), { message })
    .pipe(
      z.coerce
        .number({ invalid_type_error: "Enter a number" })
        .int("Enter a whole number")
        .min(min, `Can't be less than ${min}`)
        .max(max, `Can't be more than ${max}`),
    );
}

/**
 * A doctor's specialty, as far as a schema can check it.
 *
 * This was `z.enum(SPECIALTY_OPTIONS)` against a hardcoded array. The
 * catalogue is a table now (see prisma/schema.prisma's `Specialty`), and an
 * enum built from it at module load would be frozen for the life of the
 * process — a specialty an admin added would be rejected by the very form
 * that had just offered it. So the schema checks shape only, and every
 * server action that accepts one calls `isAssignableSpecialty` from
 * src/lib/data/specialties.ts before it writes. Shape here, membership
 * there, and membership is the half that has to be re-read anyway.
 */
export const specialtyField = z.string().trim().min(1, "Choose a specialty").max(80);
