import { z } from "zod";

/**
 * A doctor rating MrDocly.
 *
 * The rating is required and the comment is not, because a star is one tap
 * and a sentence is a decision — requiring both would cost far more responses
 * than the extra prose is worth, and the number is what the public average is
 * built from.
 */
export const platformReviewSchema = z.object({
  rating: z.coerce
    .number()
    .int("Pick a whole number of stars")
    .min(1, "Pick a rating from 1 to 5")
    .max(5, "Pick a rating from 1 to 5"),
  comment: z
    .string()
    .trim()
    // Capped because it is stored and read, not because anyone types this
    // much: an unbounded string from a form is unbounded work for the DB.
    .max(1000, "Keep it under 1000 characters")
    .optional()
    .default(""),
  /**
   * Consent to publish, asked for separately and defaulting to false. A
   * missing field means "no" — the safe reading when the answer decides
   * whether someone's name goes on a marketing page.
   */
  sharePublicly: z.coerce.boolean().optional().default(false),
});

export type PlatformReviewInput = z.input<typeof platformReviewSchema>;
