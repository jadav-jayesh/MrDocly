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

  await db.platformSettings.upsert({
    where: { id: "default" },
    update: parsed.data,
    create: { id: "default", ...parsed.data },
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
    },
  });

  revalidatePath("/admin/settings");
  revalidatePath("/login");
  return { success: true };
}
