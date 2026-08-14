import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth/session";

/**
 * Where the auth guards (src/lib/auth/guards.ts) send a request that has no
 * valid session — instead of redirecting to /login directly.
 *
 * A stale/expired/revoked session still leaves the cookie sitting in the
 * browser (a Server Component render can't mutate cookies, only Server
 * Actions and Route Handlers can — see the `cookies()` docs). Redirecting
 * straight to /login from a guard left that cookie in place, and
 * src/proxy.ts's cheap cookie-*presence* check would then bounce that
 * still-cookied /login visit straight back to `/`, which re-runs the same
 * guard, finds the same invalid session, and redirects to /login again —
 * an infinite loop between `/` and `/login` (or between `/login` and
 * whatever protected route/action the visitor was on) that never let the
 * login form itself render. This route is a Route Handler specifically so
 * it *can* delete the cookie before redirecting, breaking the loop.
 */
export async function GET(request: Request) {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  return NextResponse.redirect(new URL("/login", request.url));
}
