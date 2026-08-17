"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/guards";
import { logAudit } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/request-info";
import { platformSettingsSchema } from "@/lib/validation/settings";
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
