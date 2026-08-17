"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin, requireDoctor } from "@/lib/auth/guards";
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
 * A doctor setting or changing where their money goes.
 *
 * Any change resets `status` to "unverified", including a change made minutes
 * after an admin approved the previous one. That's the point: an approval is
 * of a specific destination, not of the doctor, so a swapped account must not
 * inherit the old one's blessing and receive the next transfer unchecked.
 */
export async function savePayoutAccountAction(input: unknown): Promise<ActionResult> {
  const user = await requireDoctor();
  const parsed = payoutAccountSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Check the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  }
  const data = parsed.data;

  const account = {
    method: data.method,
    accountHolderName: data.accountHolderName,
    accountNumber: data.method === "bank" ? data.accountNumber : null,
    ifsc: data.method === "bank" ? data.ifsc : null,
    upiVpa: data.method === "upi" ? data.upiVpa : null,
    status: "unverified",
    verifiedAt: null,
    verifiedById: null,
  };

  await db.doctorPayoutAccount.upsert({
    where: { doctorId: user.doctorId },
    create: { doctorId: user.doctorId, ...account },
    update: account,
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
  return { success: true };
}

/** Admin approving (or rejecting) a destination. Until this happens, no payout can be created for that doctor. */
export async function reviewPayoutAccountAction(doctorId: string, approve: boolean): Promise<ActionResult> {
  const admin = await requireAdmin();

  const account = await db.doctorPayoutAccount.findUnique({ where: { doctorId } });
  if (!account) return { success: false, error: "This doctor hasn't added a payout account yet." };

  await db.doctorPayoutAccount.update({
    where: { doctorId },
    data: {
      status: approve ? "verified" : "rejected",
      verifiedAt: approve ? new Date() : null,
      verifiedById: admin.id,
    },
  });

  await logAudit({
    actorUserId: admin.id,
    action: approve ? "payout_account.verify" : "payout_account.reject",
    resourceType: "DoctorPayoutAccount",
    resourceId: doctorId,
    ipAddress: await getClientIp(),
    metadata: { method: account.method },
  });

  revalidatePath("/admin/payouts");
  revalidatePath(`/admin/doctors/${doctorId}`);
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
    db.doctorPayoutAccount.findUnique({ where: { doctorId } }),
    db.platformSettings.findUnique({ where: { id: "default" } }),
  ]);
  if (account?.status !== "verified") {
    return { success: false, error: "This doctor has no verified payout account." };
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
