/**
 * The checks that turn "an admin clicked Verify" into "an admin decided".
 *
 * Pure, like src/lib/commission.ts and src/lib/payouts.ts, for the same
 * reason: these decide where money goes, and they are worth testing without a
 * database or a network in the way. The IFSC *lookup* is server-side
 * (src/lib/data/ifsc.ts); everything here is arithmetic on strings.
 *
 * None of this proves the doctor owns the account — only a penny-drop does
 * that, and it needs a vendor this project isn't onboarded to. What it does
 * is make the two failure modes that actually happen visible before money
 * moves: a typo'd account number, and a name that doesn't belong to the
 * doctor being paid.
 */

/**
 * Strips everything that legitimately varies between a bank record and a
 * registration form: honorifics, punctuation, case, and repeated spaces.
 *
 * "Dr." matters here specifically — every doctor in this system is stored as
 * "Dr. Chetan Shah" (see normalizeDoctorName in the WhatsApp webhook) and no
 * bank account is held in that name, so leaving the title in would flag every
 * single account as a mismatch.
 */
export function normalizeHolderName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\b(dr|mr|mrs|ms|prof|shri|smt)\.?\s+/g, "")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type NameMatch = {
  score: number;
  verdict: "exact" | "close" | "partial" | "mismatch";
  /** Rendered to the admin as the reason for the verdict. */
  detail: string;
};

/**
 * How much the name on the account looks like the name on the account-holder's
 * MrDocly registration.
 *
 * Token-set based rather than edit-distance: the real-world differences are
 * word-level, not character-level — a missing middle name, a surname-first
 * ordering, an initial instead of a full given name. Levenshtein over the
 * whole string scores "Shah Chetan" as badly as "Rakesh Kumar", which is
 * exactly backwards.
 *
 * Deliberately advisory. It returns a verdict for a human to weigh, never a
 * pass/fail — legitimate mismatches are common (a joint account, a maiden
 * name, a clinic's account) and auto-rejecting them would be wrong more often
 * than the fraud it prevents.
 */
export function matchHolderName(accountName: string, registeredName: string): NameMatch {
  const a = normalizeHolderName(accountName);
  const b = normalizeHolderName(registeredName);

  if (!a || !b) return { score: 0, verdict: "mismatch", detail: "One of the names is empty." };
  if (a === b) return { score: 1, verdict: "exact", detail: "Matches the registered name exactly." };

  const aTokens = new Set(a.split(" ").filter(Boolean));
  const bTokens = new Set(b.split(" ").filter(Boolean));
  const shared = [...aTokens].filter((token) => bTokens.has(token));

  // Denominator is the SMALLER set, so a bank record carrying an extra middle
  // name the registration omits still scores as a full match rather than
  // being penalised for holding more information.
  const score = shared.length / Math.min(aTokens.size, bTokens.size);

  if (score >= 1) {
    return { score: 1, verdict: "close", detail: "Same names, different order or extra middle name." };
  }
  if (score >= 0.5) {
    return {
      score,
      verdict: "partial",
      detail: `Only ${shared.length} of ${Math.min(aTokens.size, bTokens.size)} name parts match.`,
    };
  }
  return { score, verdict: "mismatch", detail: "This does not look like the registered name." };
}

/**
 * Whether a typed-twice account number agrees with itself.
 *
 * The single most valuable check in this file, and the least clever one: an
 * account number that passes `^\d{6,20}$` with one digit wrong is a valid
 * account number belonging to a stranger, and no amount of downstream review
 * catches it — the admin sees `•••• 1234` either way.
 */
export function accountNumbersAgree(a: string, b: string): boolean {
  return a.trim().length > 0 && a.trim() === b.trim();
}

/**
 * The bank code embedded in an IFSC — first four characters. Useful before a
 * network lookup, and the fallback when the lookup is unavailable.
 */
export function ifscBankCode(ifsc: string): string | null {
  const trimmed = ifsc.trim().toUpperCase();
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(trimmed) ? trimmed.slice(0, 4) : null;
}

export type VerificationSignal = {
  label: string;
  state: "pass" | "warn" | "fail" | "unknown";
  detail: string;
};

/**
 * The checklist an admin reads before approving. Assembled here rather than in
 * the component so the admin console and any future automated policy are
 * looking at exactly the same signals.
 */
export function buildVerificationSignals(input: {
  method: string;
  accountHolderName: string;
  registeredName: string;
  ifsc: string | null;
  /** Resolved branch, or null when the lookup failed or hasn't run. */
  bank: { bank: string; branch: string; city: string } | null;
}): VerificationSignal[] {
  const signals: VerificationSignal[] = [];

  const name = matchHolderName(input.accountHolderName, input.registeredName);
  signals.push({
    label: "Account holder name",
    state: name.verdict === "exact" || name.verdict === "close" ? "pass" : name.verdict === "partial" ? "warn" : "fail",
    detail: `“${input.accountHolderName}” vs registered “${input.registeredName}” — ${name.detail}`,
  });

  if (input.method === "bank") {
    signals.push(
      input.bank
        ? {
            label: "IFSC resolves to a real branch",
            state: "pass",
            detail: `${input.bank.bank} · ${input.bank.branch}${input.bank.city ? `, ${input.bank.city}` : ""}`,
          }
        : {
            label: "IFSC resolves to a real branch",
            // "unknown", never "fail": the lookup is a third-party service and
            // its being down says nothing about whether the IFSC is valid.
            state: "unknown",
            detail: input.ifsc
              ? `Couldn't resolve ${input.ifsc}. The format is valid; the directory lookup was unavailable.`
              : "No IFSC on this account.",
          },
    );
  }

  signals.push({
    label: "Ownership proven",
    state: "unknown",
    detail: "Not verifiable in-app — no penny-drop provider is configured. Confirm with the doctor directly.",
  });

  return signals;
}
