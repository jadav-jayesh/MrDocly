import type { NextConfig } from "next";

/**
 * Security headers here, not scattered per-route — a header a page forgets
 * to set is a header that silently doesn't apply. CSP nonces are threaded
 * through per-request in `src/proxy.ts`, so this list stays the same across
 * every response; only the nonce value changes.
 *
 * Two headers deliberately absent from a static list because they can't be
 * static: `Cache-Control: no-store` on patient-data routes is set per-route
 * (`export const dynamic = "force-dynamic"` + `unstable_noStore()`), not
 * globally — a blanket no-store here would also kill caching on genuinely
 * static marketing/auth pages that don't carry PHI.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      /**
       * The one deliberate exception to the blanket list above.
       *
       * `/api/public/*` is the unauthenticated read surface the marketing
       * site consumes cross-origin, and `Cross-Origin-Resource-Policy:
       * same-origin` is exactly the header that stops another origin from
       * reading the response body. Rules are applied in order and a later
       * match wins for the same key, so this narrows CORP for this prefix
       * only — every other route keeps the strict value.
       *
       * Note this is not "CORS, but in next.config": who may read the body
       * is still decided per request by the `PUBLIC_API_ALLOWED_ORIGINS`
       * allowlist in `src/lib/public-cors.ts`. This only stops a second,
       * blunter mechanism from vetoing that decision.
       */
      {
        source: "/api/public/:path*",
        headers: [{ key: "Cross-Origin-Resource-Policy", value: "cross-origin" }],
      },
    ];
  },
};

export default nextConfig;
