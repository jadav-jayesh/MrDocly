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
  if (!user) redirect("/login");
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
  if (!user.doctorId) redirect("/login");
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
  if (!user.doctorId) redirect("/login");
  return user as SessionUser & { doctorId: string };
}
