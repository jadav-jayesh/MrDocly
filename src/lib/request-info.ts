import "server-only";
import { headers } from "next/headers";

/**
 * Best-effort client IP from proxy headers — correct behind Vercel/most
 * reverse proxies, but a header a client can forge is never a strong
 * identity signal on its own. It's used here only for rate limiting and
 * audit logging, where "best effort, occasionally wrong" is an acceptable
 * cost; it is never used as an authorization decision by itself.
 */
export async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return h.get("x-real-ip") ?? "unknown";
}

export async function getUserAgent(): Promise<string> {
  const h = await headers();
  return h.get("user-agent") ?? "unknown";
}
