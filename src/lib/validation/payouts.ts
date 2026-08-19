import { z } from "zod";
import { accountNumbersAgree } from "@/lib/payout-verification";

/**
 * Where a doctor's payout money goes.
 *
 * Bank and UPI are one schema with a discriminating `method` rather than two,
 * because the form is one form — the fields swap, the submission doesn't. The
 * refinements below are what make "bank" actually mean account + IFSC instead
 * of a row with every field optional and nothing guaranteed.
 */
export const PAYOUT_METHODS = ["bank", "upi"] as const;
export type PayoutMethod = (typeof PAYOUT_METHODS)[number];

/** IFSC is a fixed shape — 4 letters, a 0, then 6 alphanumerics — and a typo here sends money nowhere. */
const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;
/** UPI VPA: `name@handle`. Loose on purpose — handles multiply faster than any allowlist can track. */
const VPA_PATTERN = /^[\w.\-]{2,64}@[a-zA-Z]{2,32}$/;

export const payoutAccountSchema = z
  .object({
    method: z.enum(PAYOUT_METHODS),
    accountHolderName: z.string().trim().min(2, "Enter the name on the account").max(120),
    accountNumber: z.string().trim().max(34).optional().default(""),
    // Length capped with a written message, not zod's default: an IFSC is
    // exactly 11 characters, and "String must contain at most 11 character(s)"
    // is the only line in this form that reads like a stack trace.
    ifsc: z.string().trim().toUpperCase().max(11, "An IFSC is exactly 11 characters").optional().default(""),
    upiVpa: z.string().trim().toLowerCase().max(80).optional().default(""),
    /**
     * Typed a second time, and compared below.
     *
     * The highest-value check in this schema despite being the dullest: an
     * account number with one digit wrong still satisfies `^\d{6,20}$`, so it
     * is a perfectly valid account number belonging to a stranger. Nothing
     * downstream catches it — the admin reviewing it sees `•••• 1234` either
     * way, and the money arrives somewhere real.
     */
    confirmAccountNumber: z.string().trim().max(34).optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (data.method === "bank") {
      if (!/^\d{6,20}$/.test(data.accountNumber)) {
        ctx.addIssue({ code: "custom", path: ["accountNumber"], message: "Enter the account number (digits only)" });
      } else if (!accountNumbersAgree(data.accountNumber, data.confirmAccountNumber)) {
        ctx.addIssue({
          code: "custom",
          path: ["confirmAccountNumber"],
          message: "Account numbers don't match",
        });
      }
      if (!IFSC_PATTERN.test(data.ifsc)) {
        ctx.addIssue({ code: "custom", path: ["ifsc"], message: "Enter a valid IFSC, e.g. HDFC0001234" });
      }
    } else if (!VPA_PATTERN.test(data.upiVpa)) {
      ctx.addIssue({ code: "custom", path: ["upiVpa"], message: "Enter a UPI ID, e.g. name@okhdfcbank" });
    }
  });
export type PayoutAccountInput = z.input<typeof payoutAccountSchema>;

/**
 * Marking a payout paid. The reference is required and not merely encouraged:
 * a transfer nobody can trace afterwards is indistinguishable from one that
 * never happened, and this row is the only record the app will ever have of
 * money leaving a bank it can't see.
 */
export const markPayoutPaidSchema = z.object({
  payoutId: z.string().min(1),
  reference: z.string().trim().min(4, "Enter the UTR or transaction reference").max(64),
});
export type MarkPayoutPaidInput = z.input<typeof markPayoutPaidSchema>;

/**
 * Rejecting a doctor's payout destination. The reason is required for the same
 * reason `Doctor.rejectionReason` is: the doctor is the only person who can
 * fix it, and "rejected" on its own tells them nothing about whether the
 * problem was the name, the IFSC, or a typo.
 */
export const reviewPayoutAccountSchema = z
  .object({
    accountId: z.string().min(1),
    approve: z.boolean(),
    reason: z.string().trim().max(300).optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (!data.approve && data.reason.length < 3) {
      ctx.addIssue({ code: "custom", path: ["reason"], message: "Tell the doctor what to fix" });
    }
  });
export type ReviewPayoutAccountInput = z.input<typeof reviewPayoutAccountSchema>;

export const markPayoutFailedSchema = z.object({
  payoutId: z.string().min(1),
  reason: z.string().trim().min(3, "Say what went wrong").max(300),
});
export type MarkPayoutFailedInput = z.input<typeof markPayoutFailedSchema>;

/** Masks all but the last 4 — what every UI shows, so a full account number is never on a screen that didn't ask for it. */
export function maskAccountNumber(accountNumber: string | null): string {
  if (!accountNumber) return "—";
  const last4 = accountNumber.slice(-4);
  return `•••• ${last4}`;
}

/** One line describing where the money goes, for tables and confirmations. */
export function describePayoutAccount(account: {
  method: string;
  accountNumber: string | null;
  ifsc: string | null;
  upiVpa: string | null;
} | null): string {
  if (!account) return "No payout account";
  return account.method === "upi"
    ? (account.upiVpa ?? "—")
    : `${maskAccountNumber(account.accountNumber)} · ${account.ifsc ?? "—"}`;
}
