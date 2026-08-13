import "server-only";
import { hash, verify } from "@node-rs/argon2";

/**
 * Argon2id, not bcrypt — OWASP's current first-choice recommendation for
 * password storage. Params at roughly the OWASP minimum (19 MiB memory,
 * 2 iterations, 1 thread); raise `memoryCost` if the deploy target has
 * headroom, since more memory cost is strictly more attacker-expensive.
 *
 * `@node-rs/argon2` uses native bindings — this file must never be
 * imported from `src/proxy.ts` (Edge runtime can't load native modules)
 * or from anything that isn't explicitly `export const runtime = "nodejs"`.
 */
const ARGON2_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

export async function hashPassword(plain: string): Promise<string> {
  return hash(plain, ARGON2_OPTIONS);
}

export async function verifyPassword(hashValue: string, plain: string): Promise<boolean> {
  return verify(hashValue, plain, ARGON2_OPTIONS);
}

/**
 * A hash of a value nobody will ever type, computed once at module load.
 * Login must hash *something* on both the "user exists" and "user doesn't
 * exist" paths, at the same cost — otherwise the two branches take
 * measurably different time, and that timing difference is enough to let
 * an attacker enumerate which emails have accounts without ever seeing an
 * error message say so.
 */
let dummyHashPromise: Promise<string> | null = null;

export function getDummyHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = hash("not-a-real-password-just-for-timing-parity", ARGON2_OPTIONS);
  }
  return dummyHashPromise;
}
