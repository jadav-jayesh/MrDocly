import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser, type SessionUser } from "@/lib/auth/session";
import type { Role } from "@/lib/auth/roles";

/**
 * The real authorization gate — called at the top of every protected
 * layout/page/Server Action. `src/proxy.ts` only checks cookie presence
 * for a fast redirect; this is the DB-backed check that actually decides
 * whether the request is allowed, and it runs regardless of what the
 * proxy did or didn't catch (see CVE-2025-29927 — middleware-only auth
 * was a documented, exploitable Next.js bug, not a theoretical risk).
 */
export async function requireRole(allowed: Role | Role[]): Promise<SessionUser> {
  const roles = Array.isArray(allowed) ? allowed : [allowed];
  const user = await getCurrentUser();
  // No valid session (missing/expired/revoked/deactivated-user) — go
  // through the cookie-clearing route, not straight to /login. A plain
  // redirect leaves the stale cookie in place, and src/proxy.ts's
  // cookie-presence check would bounce that still-cookied /login visit
  // right back here, looping forever (see the route's own doc comment).
  if (!user) redirect("/api/auth/session-expired");
  // Wrong role for a valid session — the cookie is genuinely valid here, so
  // no loop risk; proxy.ts will happily let a real /login visit through.
  if (!roles.includes(user.role as Role)) redirect("/login");
  return user;
}

/** Admin console access — role check only, no verification concept for admins. */
export async function requireAdmin(): Promise<SessionUser> {
  return requireRole("admin");
}

/**
 * Full doctor-dashboard gate: role, a linked doctor profile, and
 * `verificationStatus === "verified"`. Unverified doctors get bounced to
 * `/pending-verification` instead of `/login` — they have a real account,
 * just not one that's cleared for patient-facing screens yet.
 */
export async function requireDoctor(): Promise<SessionUser & { doctorId: string }> {
  const user = await requireRole("doctor");
  // A doctor-role account with no linked Doctor row is a broken account,
  // not a "logged in but wrong role" case — same loop risk as an invalid
  // session (see requireRole), so clear the cookie rather than bounce.
  if (!user.doctorId) redirect("/api/auth/session-expired");
  if (user.verificationStatus !== "verified") redirect("/pending-verification");
  return user as SessionUser & { doctorId: string };
}

/**
 * Same as `requireDoctor`, but allows an unverified doctor through — used
 * only by the pending-verification page itself and the profile page (a
 * doctor should be able to see/edit their own profile while awaiting
 * review).
 */
export async function requireDoctorAccount(): Promise<SessionUser & { doctorId: string }> {
  const user = await requireRole("doctor");
  if (!user.doctorId) redirect("/api/auth/session-expired");
  return user as SessionUser & { doctorId: string };
}
