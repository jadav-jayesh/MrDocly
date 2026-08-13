import "server-only";
import { db } from "@/lib/db";

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS_PER_IP = 20;
const MAX_ATTEMPTS_PER_EMAIL = 8;

/**
 * DB-backed sliding window instead of in-memory or Redis. In-memory counts
 * are silently wrong the moment this runs as more than one instance (each
 * instance has its own counter, so the *effective* limit is N × instance
 * count with no error telling you that happened); Redis/Upstash is the
 * standard fix but is a real external dependency this project doesn't
 * otherwise need. The DB is already here and already durable.
 *
 * Limited by IP *and* by email, not just IP — a distributed credential-
 * stuffing attempt rotates IPs specifically to dodge IP-only limits, but
 * it's still hammering the same target email.
 */
export async function checkLoginRateLimit(
  email: string,
  ipAddress: string,
): Promise<{ allowed: boolean; reason?: "ip" | "email" }> {
  const since = new Date(Date.now() - WINDOW_MS);

  const [ipFailures, emailFailures] = await Promise.all([
    db.loginAttempt.count({ where: { ipAddress, success: false, createdAt: { gte: since } } }),
    db.loginAttempt.count({
      where: { email: email.toLowerCase(), success: false, createdAt: { gte: since } },
    }),
  ]);

  if (ipFailures >= MAX_ATTEMPTS_PER_IP) return { allowed: false, reason: "ip" };
  if (emailFailures >= MAX_ATTEMPTS_PER_EMAIL) return { allowed: false, reason: "email" };
  return { allowed: true };
}

export async function recordLoginAttempt(email: string, ipAddress: string, success: boolean) {
  await db.loginAttempt.create({
    data: { email: email.toLowerCase(), ipAddress, success },
  });
}
