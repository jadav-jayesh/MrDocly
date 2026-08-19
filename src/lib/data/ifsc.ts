import "server-only";
import { ifscBankCode } from "@/lib/payout-verification";

/**
 * Resolves an IFSC to the branch it belongs to, via Razorpay's public IFSC
 * directory (https://ifsc.razorpay.com/IFSC).
 *
 * Chosen because it needs no account, no key, and no commercial relationship —
 * it is a public read of RBI's own published branch list. That matters: this
 * check has to work today, and every alternative (Razorpay's Fund Account
 * Validation, Cashfree, Decentro) needs onboarding first.
 *
 * It answers "does this branch exist", NOT "does this account exist" and
 * certainly not "does this doctor own it". A well-formed IFSC for a real
 * branch plus a wrong account number still resolves cleanly here. Only a
 * penny-drop closes that gap; this closes the typo'd-IFSC one, and gives the
 * admin a branch name to sanity-check against the doctor's city.
 *
 * Called from a Server Action, never the browser: the CSP in src/proxy.ts
 * sets `connect-src 'self'`, so a client-side fetch to razorpay.com is
 * blocked outright.
 */

export type IfscBranch = { ifsc: string; bank: string; branch: string; city: string };

/**
 * Process-lifetime cache. Branch records effectively never change, the set of
 * IFSCs this app ever asks about is bounded by its doctor count, and the
 * alternative is hitting a free third-party service on every keystroke-blur.
 */
const cache = new Map<string, IfscBranch | null>();

export async function lookupIfsc(rawIfsc: string): Promise<IfscBranch | null> {
  const ifsc = rawIfsc.trim().toUpperCase();
  // Shape-check before spending a network call — and before putting arbitrary
  // user input into a URL path.
  if (!ifscBankCode(ifsc)) return null;

  if (cache.has(ifsc)) return cache.get(ifsc) ?? null;

  try {
    const res = await fetch(`https://ifsc.razorpay.com/${ifsc}`, {
      // An admin or a doctor is waiting on a form; a slow directory must not
      // hold the request open.
      signal: AbortSignal.timeout(4000),
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    // 404 is a real answer — that IFSC is not in the directory — and worth
    // caching so a doctor retyping a wrong code doesn't re-hit the service.
    if (res.status === 404) {
      cache.set(ifsc, null);
      return null;
    }
    if (!res.ok) return null; // transient: not cached, so the next attempt retries

    const body = (await res.json()) as { BANK?: string; BRANCH?: string; CITY?: string };
    if (!body.BANK) return null;

    const branch: IfscBranch = {
      ifsc,
      bank: body.BANK,
      branch: body.BRANCH ?? "",
      city: body.CITY ?? "",
    };
    cache.set(ifsc, branch);
    return branch;
  } catch (err) {
    // Never throws to the caller. A directory being unreachable must not stop
    // a doctor saving their account or an admin reviewing it — it just means
    // the checklist shows "unknown" instead of a branch name.
    console.error(`IFSC lookup failed for ${ifsc}:`, err);
    return null;
  }
}
