import type { NextRequest } from "next/server";
import { getVerifiedDoctors, getVerifiedSpecialties } from "@/lib/data/doctors";
import { publicCorsHeaders, publicCorsPreflight } from "@/lib/public-cors";

/**
 * GET /api/public/doctors — the verified-doctor listing the marketing site
 * renders.
 *
 * The only unauthenticated read surface in this app, and the only route
 * handler at all: every other read is a React Server Component and every
 * write is a Server Action. It exists because the landing page is a separate
 * deployment (a Vite SPA behind Express) that cannot import a Server
 * Component, and duplicating the doctor list into the landing page's own
 * database would mean a doctor verified in the admin console stays invisible
 * on the marketing site until someone remembers to copy the row across.
 *
 * Three things keep "public read endpoint on a medical app" from being a
 * mistake:
 *
 * 1. The field whitelist is enforced in the Prisma `select` itself
 *    (`src/lib/data/doctors.ts`), so `email` / `passwordHash` are never
 *    loaded, not merely never printed.
 * 2. Only `verificationStatus: "verified"` rows with an active user account
 *    are readable, and that predicate is hard-coded in the data layer rather
 *    than derived from a query parameter.
 * 3. Nothing patient-adjacent is reachable from here — no appointments, no
 *    consultations, no per-doctor booking density.
 *
 * Response shape (stable — the landing page's proxy passes it through):
 *
 *   200 { ok: true, count, specialties: string[], doctors: PublicDoctor[] }
 *   400 { ok: false, error: { code: "bad_request", message } }
 *   500 { ok: false, error: { code: "server_error", message } }
 */

// The `nextSlot` label is computed against "now", so a cached response goes
// stale in a way a visitor can see. Rendered per request; the Cache-Control
// below still lets a CDN hold it for a minute, which is well inside the
// 30-minute slot granularity.
export const dynamic = "force-dynamic";

const MAX_LIMIT = 48;
const DEFAULT_LIMIT = 24;

export async function OPTIONS(request: NextRequest): Promise<Response> {
  return publicCorsPreflight(request.headers.get("origin"));
}

export async function GET(request: NextRequest): Promise<Response> {
  const cors = publicCorsHeaders(request.headers.get("origin"));
  const params = request.nextUrl.searchParams;

  // Trimmed and length-capped before it reaches the query. It is an exact
  // match on an indexed-enough column rather than a `contains`, so there is
  // no pattern to abuse, but an unbounded string in a WHERE clause is still
  // free work for anyone who asks.
  const specialtyParam = (params.get("specialty") ?? "").trim().slice(0, 64);
  const specialty = specialtyParam && specialtyParam !== "all" ? specialtyParam : undefined;

  const rawLimit = params.get("limit");
  let limit = DEFAULT_LIMIT;
  if (rawLimit !== null) {
    const parsed = Number.parseInt(rawLimit, 10);
    if (!Number.isFinite(parsed) || parsed < 1) {
      return Response.json(
        { ok: false, error: { code: "bad_request", message: "`limit` must be a positive integer." } },
        { status: 400, headers: cors },
      );
    }
    limit = Math.min(parsed, MAX_LIMIT);
  }

  try {
    // `specialties` is always the full unfiltered set, not the set matching
    // the current filter — the consumer renders it as a filter row, and a
    // row that loses its own options the moment you use one is a dead end.
    const [doctors, specialties] = await Promise.all([
      getVerifiedDoctors({ specialty, limit }),
      getVerifiedSpecialties(),
    ]);

    return Response.json(
      { ok: true, count: doctors.length, specialties, doctors },
      {
        status: 200,
        headers: {
          ...cors,
          "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
        },
      },
    );
  } catch (error) {
    // Logged in full, returned as a fixed string: a Prisma error message can
    // carry the query and column names, and this response goes to anyone.
    console.error("[api/public/doctors] query failed", error);
    return Response.json(
      { ok: false, error: { code: "server_error", message: "Unable to load doctors right now." } },
      { status: 500, headers: cors },
    );
  }
}
