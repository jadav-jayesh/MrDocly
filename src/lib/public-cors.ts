import { env } from "@/env";

/**
 * CORS for the `/api/public/*` surface.
 *
 * Allowlist-driven, never reflect-anything: echoing back whatever `Origin`
 * arrives is the standard way this gets written and it makes the header
 * decorative. The list comes from `PUBLIC_API_ALLOWED_ORIGINS` so a new
 * tenant/deployment is an env change, not a rebuild.
 *
 * Requests with no `Origin` header at all — server-to-server calls, curl,
 * the landing page's Express proxy — are not CORS requests and are not
 * affected by anything here. That is the primary path in this system; the
 * headers below exist for the direct-from-browser case.
 */

function allowlist(): string[] {
  return env.PUBLIC_API_ALLOWED_ORIGINS.split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);
}

/**
 * @returns the headers to merge into the response. Empty (apart from `Vary`)
 *   when the origin isn't allowed — the request still succeeds, the browser
 *   just refuses to hand the body to the calling page, which is the correct
 *   CORS failure mode.
 */
export function publicCorsHeaders(origin: string | null): Record<string, string> {
  // Always vary: without it a CDN can cache the allowed-origin response and
  // serve it, headers and all, to a page from a different origin.
  const headers: Record<string, string> = { Vary: "Origin" };
  if (!origin) return headers;

  const allowed = allowlist();
  const normalized = origin.replace(/\/$/, "");
  const wildcard = allowed.includes("*");
  if (!wildcard && !allowed.includes(normalized)) return headers;

  // The concrete origin even under a wildcard: `*` and `Vary: Origin`
  // together confuse enough intermediaries to be worth avoiding, and the
  // echoed value is safe here because it has already cleared the allowlist.
  headers["Access-Control-Allow-Origin"] = normalized;
  headers["Access-Control-Allow-Methods"] = "GET, OPTIONS";
  headers["Access-Control-Allow-Headers"] = "Content-Type";
  headers["Access-Control-Max-Age"] = "600";
  // `Cross-Origin-Resource-Policy` also has to be relaxed for this prefix or
  // it vetoes the above — but it is set in next.config.ts rather than here.
  // A header set on the response is silently overridden by a matching
  // next.config rule, so setting it in both places means the copy in this
  // file does nothing while looking like it does.
  return headers;
}

/** Preflight. 204, no body, same allowlist decision as the GET. */
export function publicCorsPreflight(origin: string | null): Response {
  return new Response(null, { status: 204, headers: publicCorsHeaders(origin) });
}
