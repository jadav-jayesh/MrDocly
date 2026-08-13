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
  },
  experimental__runtimeEnv: {},
});
