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

/**
 * In production, Nginx puts two apps behind one origin: the landing page
 * (`landing/`, a static Vite build) at `/`, and this Next app on everything
 * else — see deploy/nginx-mrdocly.conf.
 *
 * Locally there is no Nginx, so `localhost:3000/` hit this app's own root
 * route and redirected to /login, and the landing was only reachable on its
 * own port. That mismatch is a trap: the thing you test is not the thing you
 * ship, and "the landing page doesn't open" is the entirely reasonable
 * conclusion.
 *
 * These dev-only rewrites reproduce the Nginx split. `beforeFiles` runs ahead
 * of this app's filesystem routes, so `/` reaches the landing instead of
 * `src/app/page.tsx`; every real app route (/login, /admin, /api, …) is
 * untouched and still served by Next.
 *
 * Requires the landing dev server to be running (`cd landing && npm run dev`).
 * Without it these paths fail to connect rather than falling back — a silent
 * fallback to the login redirect is what caused the confusion in the first
 * place. Override the target with LANDING_DEV_URL if you run it elsewhere.
 */
const LANDING_DEV_URL = process.env.LANDING_DEV_URL ?? "http://localhost:5173";

const landingRewrites = [
  { source: "/", destination: `${LANDING_DEV_URL}/` },
  // Every client route the landing's router owns (see landing/src/App.jsx).
  // Listed explicitly rather than proxying everything unmatched: a catch-all
  // would swallow this app's own 404s and hand a mistyped /adminn to the
  // landing. Missing one shows up only on reload or a direct link — the
  // in-app click is client-side and works either way — so add new landing
  // routes here when they appear.
  { source: "/doctor", destination: `${LANDING_DEV_URL}/doctor` },
  { source: "/doctors", destination: `${LANDING_DEV_URL}/doctors` },
  // A single doctor's public profile. Production needs no equivalent: Nginx
  // ends with `try_files $uri $uri/ /index.html`, which already hands any
  // unmatched path to the landing SPA.
  { source: "/doctors/:id", destination: `${LANDING_DEV_URL}/doctors/:id` },
  { source: "/contact", destination: `${LANDING_DEV_URL}/contact` },
  { source: "/privacy", destination: `${LANDING_DEV_URL}/privacy` },
  { source: "/terms", destination: `${LANDING_DEV_URL}/terms` },
  // The landing calls /api/doctors for its live doctor list; Nginx rewrites
  // that onto this app's public read surface. Same mapping here, or the list
  // is empty locally and full in production.
  { source: "/api/doctors", destination: "/api/public/doctors" },
  // Vite's own dev plumbing: bundled modules, HMR client, dependency
  // pre-bundle cache, and the landing's static art.
  { source: "/assets/:path*", destination: `${LANDING_DEV_URL}/assets/:path*` },
  { source: "/images/:path*", destination: `${LANDING_DEV_URL}/images/:path*` },
  { source: "/src/:path*", destination: `${LANDING_DEV_URL}/src/:path*` },
  { source: "/@vite/:path*", destination: `${LANDING_DEV_URL}/@vite/:path*` },
  { source: "/@react-refresh", destination: `${LANDING_DEV_URL}/@react-refresh` },
  { source: "/@fs/:path*", destination: `${LANDING_DEV_URL}/@fs/:path*` },
  { source: "/node_modules/:path*", destination: `${LANDING_DEV_URL}/node_modules/:path*` },
  { source: "/favicon.svg", destination: `${LANDING_DEV_URL}/favicon.svg` },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    // Production serves the landing from Nginx, not from this process.
    if (process.env.NODE_ENV !== "development") return [];
    return { beforeFiles: landingRewrites, afterFiles: [], fallback: [] };
  },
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
      /**
       * The service worker is the one file that must never be served stale.
       * A cached sw.js is a worker the app can no longer replace — the fix for
       * a bad one would be waiting out someone else's cache. `no-cache` still
       * allows a conditional request, so this costs a 304, not a download.
       */
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;
