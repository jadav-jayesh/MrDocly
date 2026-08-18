"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/guards";
import { logAudit } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/request-info";
import { platformSettingsSchema } from "@/lib/validation/settings";
import { getBusinessDisplayNumber } from "@/lib/whatsapp-api";
import { isSameWaNumber } from "@/lib/whatsapp-link";
import type { ActionResult } from "@/lib/actions/types";

export async function updatePlatformSettingsAction(input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = platformSettingsSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { success: false, error: "Check the highlighted fields.", fieldErrors };
  }

  /**
   * Refuse a booking number that is provably not this platform's own.
   *
   * Every doctor's QR encodes this value, and a wrong one fails silently and
   * expensively: patients scan, WhatsApp opens a chat with a stranger, the
   * message is never delivered anywhere, and the only symptom is bookings
   * that don't arrive. Codes are printed onto desk cards and posters, so it
   * is discovered late and fixed by reprinting.
   *
   * Only a CONFIRMED mismatch blocks. `getBusinessDisplayNumber()` returns
   * null whenever it couldn't reach Meta, and null must not stop an admin
   * from editing commission rates because a token expired.
   */
  if (parsed.data.bookingWhatsapp !== "") {
    const actual = await getBusinessDisplayNumber();
    if (actual && !isSameWaNumber(parsed.data.bookingWhatsapp, actual)) {
      return {
        success: false,
        error: "That isn't the number behind your WhatsApp Business account.",
        fieldErrors: {
          bookingWhatsapp: `Meta reports this account's number as ${actual}. Every doctor's QR encodes this value, so a wrong number means patients reach nobody.`,
        },
      };
    }
  }

  // The form takes rupees because that's what an admin thinks in; the column
  // is paise because every other amount in the payout system is. Converting
  // at exactly one boundary is what keeps ₹500 from ever being stored as ₹5.
  const { minPayoutRupees, ...rest } = parsed.data;
  const data = { ...rest, minPayoutPaise: minPayoutRupees * 100 };

  await db.platformSettings.upsert({
    where: { id: "default" },
    update: data,
    create: { id: "default", ...data },
  });

  await logAudit({
    actorUserId: admin.id,
    action: "settings.update",
    resourceType: "PlatformSettings",
    resourceId: "default",
    ipAddress: await getClientIp(),
    // The default rate decides what every non-overridden doctor is billed —
    // record the value so a later "why did our take change?" is answerable.
    // The switch matters even more: while it's off nobody is billed at all.
    metadata: {
      defaultCommissionPercent: parsed.data.defaultCommissionPercent,
      commissionEnabled: parsed.data.commissionEnabled,
      payoutHoldDays: parsed.data.payoutHoldDays,
      minPayoutPaise: data.minPayoutPaise,
    },
  });

  revalidatePath("/admin/settings");
  revalidatePath("/login");
  return { success: true };
}
