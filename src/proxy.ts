import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "mrdocly_session";
const PROTECTED_PREFIXES = ["/admin", "/dashboard", "/pending-verification"];
const AUTH_PAGES = ["/login", "/register"];

/**
 * A fresh nonce per request, threaded through `x-nonce` so the root layout
 * can read it (via `headers()`) and Next.js can attach it to its own
 * framework-injected inline scripts — the documented Next.js nonce-CSP
 * pattern. `'unsafe-inline'` in a CSP is what most teams ship by default;
 * a nonce is the actual mitigation `'unsafe-inline'` only pretends to be.
 */
function buildCsp(nonce: string): string {
  // React's dev-mode-only stack-trace reconstruction calls eval(); it never
  // does in production (React's own guarantee), so 'unsafe-eval' is scoped
  // to non-production builds only — the deployed CSP stays eval-free.
  const scriptSrc =
    process.env.NODE_ENV === "production"
      ? `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`
      : `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'unsafe-eval'`;

  const directives = [
    `default-src 'self'`,
    scriptSrc,
    `style-src 'self' 'unsafe-inline'`, // Tailwind's runtime style injection has no nonce hook yet
    `img-src 'self' data: blob:`,
    `font-src 'self' data:`,
    `connect-src 'self'`,
    // Both would fall back to default-src, but the PWA depends on them, and
    // an implicit dependency is one a future default-src edit breaks silently.
    `worker-src 'self'`,
    `manifest-src 'self'`,
    `frame-ancestors 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `object-src 'none'`,
  ];

  // `upgrade-insecure-requests` forces the browser to fetch every subresource
  // over HTTPS. Correct once TLS is in front, but fatal on a plain-http deploy
  // (e.g. a bare-IP launch before a domain/cert exists): it silently blocks all
  // CSS/JS/images. Only emit it when APP_URL is https, so it auto-enables the
  // moment a cert is added and never breaks the http phase.
  if (process.env.APP_URL?.startsWith("https://")) {
    directives.push(`upgrade-insecure-requests`);
  }

  return directives.join("; ");
}

/**
 * Runs on every request, at the edge, before any route renders. It does
 * exactly one auth job: redirect an obviously-logged-out visitor to
 * /login before a protected page even starts rendering, purely for UX (no
 * flash of a dashboard/admin shell that immediately bounces). It checks
 * *cookie presence only* — no signature verification, no DB call, and
 * critically, no role check (the Edge runtime can't reach Prisma, and this
 * cookie doesn't encode a role — it's an opaque token).
 *
 * That's a deliberate scope limit, not a shortcut: this app's session
 * tokens are opaque (hashed in the DB, nothing to verify without a DB
 * round-trip). The real, authoritative check — is this token valid, not
 * expired, not revoked, does this account have the right role and (for
 * doctors) verification status — happens in `requireAdmin()` /
 * `requireDoctor()` / `requireDoctorAccount()` (`src/lib/auth/guards.ts`)
 * inside every protected Server Component and Server Action, regardless of
 * what this file did. That split matters concretely: CVE-2025-29927 was a
 * real, patched Next.js bug where a crafted header let requests skip this
 * file (then called `middleware.ts`) entirely — an app whose *only* auth
 * check lived here had no authorization at all until it patched.
 * Proxy-as-UX-redirect, database-as-source-of-truth means that class of bug
 * degrades this app to "occasionally shows a protected page's shell before
 * its own server-side check redirects," not "serves patient or admin data
 * to anyone."
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSessionCookie = request.cookies.has(SESSION_COOKIE);

  const isProtected = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));
  if (isProtected && !hasSessionCookie) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  const isAuthPage = AUTH_PAGES.some((p) => pathname === p);
  if (isAuthPage && hasSessionCookie) {
    // Role is unknown at the edge (opaque cookie, no DB access here) — send
    // an already-logged-in visitor to the root dispatcher, which looks up
    // the real session server-side and routes to /admin, /dashboard, or
    // /pending-verification as appropriate (see src/app/page.tsx).
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  const nonce = crypto.randomUUID().replaceAll("-", "");
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  // Runs on every page request (not just protected ones) because the nonce/
  // CSP header has to apply everywhere; static assets are excluded since
  // they don't render HTML and don't need a CSP header.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)"],
};
