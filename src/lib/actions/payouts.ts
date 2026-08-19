"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin, requireDoctor } from "@/lib/auth/guards";
import { lookupIfsc } from "@/lib/data/ifsc";
import { getCurrentUser } from "@/lib/auth/session";
import { logAudit } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/request-info";
import { canCreatePayout, formatPaise } from "@/lib/payouts";
import {
  createPayoutForDoctor,
  markPayoutFailed,
  markPayoutPaid,
} from "@/lib/data/payouts";
import {
  markPayoutFailedSchema,
  markPayoutPaidSchema,
  payoutAccountSchema,
  reviewPayoutAccountSchema,
} from "@/lib/validation/payouts";
import type { ActionResult } from "@/lib/actions/types";

function fieldErrorsFrom(issues: { path: PropertyKey[]; message: string }[]) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

/**
 * A doctor setting or changing one of their payout destinations.
 *
 * Keyed on (doctor, method): a doctor can hold one bank account and one UPI
 * ID at once, and saving one never disturbs the other.
 *
 * Any change resets that account's `status` to "unverified", including a
 * change made minutes after an admin approved it. That's the point: an
 * approval is of a specific destination, not of the doctor, so swapped
 * details must not inherit the old blessing and receive the next transfer
 * unchecked.
 */
/**
 * Resolves an IFSC to its branch for the account forms.
 *
 * A Server Action rather than a client fetch because the CSP sets
 * `connect-src 'self'` (src/proxy.ts) — the browser cannot reach
 * ifsc.razorpay.com at all. Guarded by a login for the same reason any action
 * is: unauthenticated it would be a free proxy to a third-party service.
 *
 * Returns null for both "not a real branch" and "couldn't check". The caller
 * renders those differently, but neither is an error worth failing a form for.
 */
export async function lookupIfscAction(ifsc: string): Promise<{ bank: string; branch: string; city: string } | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const branch = await lookupIfsc(ifsc);
  return branch ? { bank: branch.bank, branch: branch.branch, city: branch.city } : null;
}

export async function savePayoutAccountAction(input: unknown): Promise<ActionResult> {
  const user = await requireDoctor();
  const parsed = payoutAccountSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  }
  const data = parsed.data;

  const account = {
    accountHolderName: data.accountHolderName,
    accountNumber: data.method === "bank" ? data.accountNumber : null,
    ifsc: data.method === "bank" ? data.ifsc : null,
    upiVpa: data.method === "upi" ? data.upiVpa : null,
  };

  await db.$transaction(async (tx) => {
    // The first destination a doctor saves becomes the primary one, so a
    // doctor who only ever adds one never has to make a choice they don't
    // know they are being offered.
    const existingCount = await tx.doctorPayoutAccount.count({ where: { doctorId: user.doctorId } });
    const existing = await tx.doctorPayoutAccount.findUnique({
      where: { doctorId_method: { doctorId: user.doctorId, method: data.method } },
      select: { isPrimary: true, accountHolderName: true, accountNumber: true, ifsc: true, upiVpa: true },
    });

    /**
     * Approval describes a set of values, so it survives exactly as long as
     * those values do.
     *
     * Changing any of them must drop the account back to "unverified" — the
     * whole point is that a swapped account can't inherit an approval given
     * for a different one. But pressing Update without editing anything
     * changes nothing, and revoking a verified doctor's approval for that
     * costs them their next payout while proving nothing: the admin already
     * approved these exact values.
     *
     * Compared field by field against what is stored rather than trusting the
     * client to say whether it edited anything. All four fields count —
     * accountHolderName included, because that is what the admin name-matched
     * against when they approved.
     */
    const unchanged =
      !!existing &&
      existing.accountHolderName === account.accountHolderName &&
      existing.accountNumber === account.accountNumber &&
      existing.ifsc === account.ifsc &&
      existing.upiVpa === account.upiVpa;

    const verification = unchanged ? {} : { status: "unverified", verifiedAt: null, verifiedById: null, rejectionReason: null };

    await tx.doctorPayoutAccount.upsert({
      where: { doctorId_method: { doctorId: user.doctorId, method: data.method } },
      create: {
        doctorId: user.doctorId,
        method: data.method,
        isPrimary: existingCount === 0,
        status: "unverified",
        ...account,
      },
      // isPrimary is left alone on update — editing your bank details is not
      // a statement about where the money should go.
      update: { ...account, ...verification, isPrimary: existing?.isPrimary ?? false },
    });
  });

  await logAudit({
    actorUserId: user.id,
    action: "payout_account.update",
    resourceType: "DoctorPayoutAccount",
    resourceId: user.doctorId,
    ipAddress: await getClientIp(),
    // Deliberately no account number or VPA in the metadata — the audit log is
    // read by every admin, and this row only needs to say that it changed.
    metadata: { method: data.method },
  });

  revalidatePath("/dashboard/earnings");
  // The admin payouts page lists verification status; a save that resets it
  // must not leave that list showing the old one.
  revalidatePath("/admin/payouts");
  return { success: true };
}

/**
 * A doctor choosing which of their saved destinations the next payout goes
 * to. Verification status is untouched: which account is primary and whether
 * an admin has approved it are separate questions, and createPayoutAction
 * checks both.
 */
export async function setPrimaryPayoutAccountAction(accountId: string): Promise<ActionResult> {
  const user = await requireDoctor();

  const account = await db.doctorPayoutAccount.findUnique({ where: { id: accountId } });
  // Ownership check, not a nicety: without it any doctor could re-point
  // another doctor's payouts by guessing an id.
  if (!account || account.doctorId !== user.doctorId) {
    return { success: false, error: "Payout account not found." };
  }

  await db.$transaction([
    db.doctorPayoutAccount.updateMany({
      where: { doctorId: user.doctorId },
      data: { isPrimary: false },
    }),
    db.doctorPayoutAccount.update({ where: { id: accountId }, data: { isPrimary: true } }),
  ]);

  await logAudit({
    actorUserId: user.id,
    action: "payout_account.set_primary",
    resourceType: "DoctorPayoutAccount",
    resourceId: accountId,
    ipAddress: await getClientIp(),
    metadata: { method: account.method },
  });

  revalidatePath("/dashboard/earnings");
  revalidatePath("/admin/payouts");
  return { success: true };
}

/** Admin approving (or rejecting) one destination. Until the PRIMARY one is approved, no payout can be created for that doctor. */
export async function reviewPayoutAccountAction(input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = reviewPayoutAccountSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  }
  const { accountId, approve, reason } = parsed.data;

  const account = await db.doctorPayoutAccount.findUnique({ where: { id: accountId } });
  if (!account) return { success: false, error: "That payout account no longer exists." };

  await db.doctorPayoutAccount.update({
    where: { id: accountId },
    data: {
      status: approve ? "verified" : "rejected",
      verifiedAt: approve ? new Date() : null,
      verifiedById: admin.id,
      // Cleared on approval: it describes why the account is currently
      // rejected, so leaving a stale reason on an approved account would be
      // worse than having none.
      rejectionReason: approve ? null : reason,
    },
  });

  await logAudit({
    actorUserId: admin.id,
    action: approve ? "payout_account.verify" : "payout_account.reject",
    resourceType: "DoctorPayoutAccount",
    resourceId: accountId,
    ipAddress: await getClientIp(),
    metadata: { method: account.method, doctorId: account.doctorId, ...(approve ? {} : { reason }) },
  });

  revalidatePath("/admin/payouts");
  revalidatePath("/dashboard/earnings");
  revalidatePath(`/admin/doctors/${account.doctorId}`);
  return { success: true };
}

/**
 * Locks a doctor's payable balance into a draft payout. Re-checks both gates
 * server-side rather than trusting the button that was disabled in the UI —
 * a stale tab is exactly how a payout to an unverified account would happen.
 */
export async function createPayoutAction(doctorId: string): Promise<ActionResult> {
  const admin = await requireAdmin();

  const [account, settings] = await Promise.all([
    // The PRIMARY account specifically: a doctor with a verified bank account
    // who has since pointed payouts at an unverified UPI ID must not pass
    // this gate on the strength of the account the money isn't going to.
    db.doctorPayoutAccount.findFirst({ where: { doctorId, isPrimary: true } }),
    db.platformSettings.findUnique({ where: { id: "default" } }),
  ]);
  if (!account) return { success: false, error: "This doctor hasn't chosen a payout destination yet." };
  if (account.status !== "verified") {
    return { success: false, error: "This doctor's payout destination isn't verified." };
  }

  const entries = await db.earningEntry.findMany({
    where: { doctorId, status: "payable", payoutId: null },
    select: { netPaise: true },
  });
  const payablePaise = entries.reduce((sum, entry) => sum + entry.netPaise, 0);
  const minPayoutPaise = settings?.minPayoutPaise ?? 50_000;

  if (!canCreatePayout(payablePaise, minPayoutPaise)) {
    return {
      success: false,
      error:
        payablePaise <= 0
          ? "Nothing payable — this doctor's balance is zero or owed back to the platform."
          : `Balance is under the ${formatPaise(minPayoutPaise)} minimum.`,
    };
  }

  const payout = await createPayoutForDoctor(doctorId, admin.id);
  if (!payout) return { success: false, error: "Nothing payable — it may have just been paid out." };

  await logAudit({
    actorUserId: admin.id,
    action: "payout.create",
    resourceType: "Payout",
    resourceId: payout.id,
    ipAddress: await getClientIp(),
    metadata: { doctorId, netPaise: payout.netPaise },
  });

  revalidatePath("/admin/payouts");
  return { success: true };
}

export async function markPayoutPaidAction(input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = markPayoutPaidSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  }
  const { payoutId, reference } = parsed.data;

  const applied = await markPayoutPaid(payoutId, reference);
  if (!applied) return { success: false, error: "This payout isn't awaiting settlement anymore." };

  await logAudit({
    actorUserId: admin.id,
    action: "payout.paid",
    resourceType: "Payout",
    resourceId: payoutId,
    ipAddress: await getClientIp(),
    // The reference IS the record — nothing else in this system can see the
    // bank, so without it there's no way to answer "was this really sent?"
    metadata: { reference },
  });

  revalidatePath("/admin/payouts");
  return { success: true };
}

export async function markPayoutFailedAction(input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = markPayoutFailedSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  }
  const { payoutId, reason } = parsed.data;

  const applied = await markPayoutFailed(payoutId, reason);
  if (!applied) return { success: false, error: "This payout isn't awaiting settlement anymore." };

  await logAudit({
    actorUserId: admin.id,
    action: "payout.failed",
    resourceType: "Payout",
    resourceId: payoutId,
    ipAddress: await getClientIp(),
    metadata: { reason },
  });

  revalidatePath("/admin/payouts");
  return { success: true };
}
