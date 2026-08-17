import "server-only";
import { randomBytes, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import type { Role } from "@/lib/auth/roles";

export const SESSION_COOKIE = "mrdocly_session";

/**
 * Role-driven TTL, carried over from when these were two separate apps
 * with two separate hardcoded policies: admin sessions stay short (this
 * cookie can deactivate users and decide who's a verified doctor, so it
 * shouldn't outlive a shift) while doctor sessions get a full week. Now
 * that login is unified, the policy has to be looked up per-session
 * instead of being a per-app constant.
 */
const SESSION_TTL_MS: Record<Role, number> = {
  admin: 1000 * 60 * 60 * 8, // 8 hours
  doctor: 1000 * 60 * 60 * 24 * 7, // 7 days
};

/**
 * The cookie holds a random opaque token; only its SHA-256 hash is ever
 * stored. A DB leak (backup, injection, whatever) doesn't hand out replay-
 * able session tokens — SHA-256 is intentionally *fast*, not
 * password-style slow hashing, because this token already has 256 bits of
 * real entropy (unlike a human password), so there's nothing for a slow
 * hash to protect against that the entropy doesn't already cover, and a
 * fast hash keeps every authenticated request cheap.
 */
function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  doctorId: string | null;
  verificationStatus: string | null;
};

/**
 * Creates a session row and sets the cookie. Called only from the login
 * Server Action, never from a GET — issuing a session is a mutation.
 */
export async function createSession(
  userId: string,
  meta: { userAgent?: string; ipAddress?: string },
) {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { role: true },
  });
  const ttlMs = SESSION_TTL_MS[user.role as Role] ?? SESSION_TTL_MS.doctor;

  const raw = generateToken();
  const tokenHash = hashToken(raw);
  const expiresAt = new Date(Date.now() + ttlMs);

  await db.session.create({
    data: {
      tokenHash,
      userId,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
      expiresAt,
    },
  });

  const jar = await cookies();
  jar.set(SESSION_COOKIE, raw, {
    httpOnly: true,
    // A `Secure` cookie is silently dropped by browsers over plain http on a
    // real host (http://localhost is the only exemption — which is why local
    // dev worked but a bare-IP deploy didn't). Tie `Secure` to whether the app
    // is actually served over TLS (APP_URL), not just NODE_ENV, so an http
    // launch keeps the session and it auto-hardens the moment a cert is added.
    secure: process.env.APP_URL?.startsWith("https://") ?? false,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/**
 * The authoritative check. Middleware only looks at whether the cookie
 * exists (Edge-safe, no DB) so it can redirect before a protected page
 * even starts rendering — this is the real, DB-backed validation that
 * runs in every Server Component layout and every Server Action that
 * touches doctor/patient data. A request that got past middleware because
 * it happened to carry *a* cookie still has to pass this before it
 * reaches anything real (see CVE-2025-29927 — middleware-only auth was a
 * documented, exploitable Next.js bug, not a theoretical risk).
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (!raw) return null;

  const tokenHash = hashToken(raw);
  const session = await db.session.findUnique({
    where: { tokenHash },
    include: { user: { include: { doctor: true } } },
  });

  if (!session || session.revokedAt || session.expiresAt < new Date() || !session.user.active) {
    return null;
  }

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role,
    doctorId: session.user.doctor?.id ?? null,
    verificationStatus: session.user.doctor?.verificationStatus ?? null,
  };
}

/** Revokes the current session and clears the cookie — used by logout. */
export async function destroyCurrentSession() {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (raw) {
    const tokenHash = hashToken(raw);
    await db.session.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  jar.delete(SESSION_COOKIE);
}

/**
 * "Log out everywhere" / forced invalidation on password change — the
 * entire reason sessions live in a table instead of being a stateless
 * signed JWT that can only be killed by rotating the secret for every
 * user at once.
 */
export async function revokeAllSessionsForUser(userId: string) {
  await db.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/**
 * Same idea, but for a user changing their own password: revoke every
 * *other* session (other devices/tabs) while leaving the one they're
 * actively using alone, so saving a new password doesn't immediately log
 * them out of the page they just used to save it.
 */
export async function revokeOtherSessionsForCurrentUser(userId: string) {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  const currentTokenHash = raw ? hashToken(raw) : null;

  await db.session.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(currentTokenHash ? { tokenHash: { not: currentTokenHash } } : {}),
    },
    data: { revokedAt: new Date() },
  });
}
