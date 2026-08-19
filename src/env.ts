import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

/**
 * Validated at boot, not discovered at runtime. No SESSION_SECRET here —
 * sessions are opaque random tokens hashed at rest (see
 * `src/lib/auth/session.ts`), not signed, so there's nothing for a secret
 * to protect that the token's own entropy doesn't already cover.
 */
export const env = createEnv({
  server: {
    DATABASE_URL: z.string().min(1),
    APP_URL: z.string().url(),
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

    /**
     * Comma-separated browser origins allowed to call `/api/public/*`
     * cross-origin — the marketing site, typically. `*` opts every origin
     * in, which is defensible for this endpoint (read-only, no credentials,
     * no PII) but is not the default: an unset value means same-origin only,
     * and the landing page's own server-side proxy keeps working either way
     * because server-to-server requests never send an `Origin` header.
     *
     * This being an env var rather than a constant is what makes a second
     * deployment a config change instead of a code change.
     */
    PUBLIC_API_ALLOWED_ORIGINS: z.string().default(""),

    /**
     * WhatsApp Cloud API (Meta) — booking over WhatsApp, gated behind these
     * six. All required: the webhook route is unreachable/unusable without
     * a full set, so failing fast at boot beats a runtime 500 mid-flow.
     */
    WHATSAPP_VERIFY_TOKEN: z.string().min(1),
    WHATSAPP_APP_SECRET: z.string().min(1),
    WHATSAPP_ACCESS_TOKEN: z.string().min(1),
    WHATSAPP_PHONE_NUMBER_ID: z.string().min(1),
    WHATSAPP_FLOW_ID: z.string().min(1),
    WHATSAPP_FLOW_MODE: z.enum(["draft", "published"]).default("published"),

    /**
     * PhonePe Standard Checkout (v2) — consultation-fee payment over
     * WhatsApp. Optional: payment is entirely additive (see
     * isPhonePeConfigured() in src/lib/phonepe.ts) — leaving these unset
     * just means every booking confirms instantly with no payment step,
     * not a boot failure.
     */
    PHONEPE_CLIENT_ID: z.string().optional(),
    PHONEPE_CLIENT_VERSION: z.string().optional(),
    PHONEPE_CLIENT_SECRET: z.string().optional(),
    PHONEPE_ENV: z.enum(["sandbox", "production"]).default("sandbox"),
    /** Auth for src/app/api/payments/phonepe-webhook/route.ts — unset disables that route (401s everything), sweep polling still works. */
    PHONEPE_WEBHOOK_USERNAME: z.string().optional(),
    PHONEPE_WEBHOOK_PASSWORD: z.string().optional(),

    /**
     * How much data must sit behind the "doctors rate MrDocly" numbers on
     * /doctor before they are published. See src/lib/platform-rating.ts for
     * why a thin average is worse than no average.
     *
     * Configurable because the right line moves with the roster, and because
     * the defaults are unreachable on a small one: a doctor may hold exactly
     * one rating, so the average cannot clear 20 responses until there are 20
     * verified doctors. A staging deployment that wants to see the real
     * component lowers these rather than editing code.
     */
    PLATFORM_MIN_RATINGS: z.coerce.number().int().min(1).default(20),
    PLATFORM_MIN_DOCTORS: z.coerce.number().int().min(1).default(25),
  },
  experimental__runtimeEnv: {},
});
