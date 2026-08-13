"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/guards";
import { revokeAllSessionsForUser } from "@/lib/auth/session";
import { logAudit } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/request-info";
import type { ActionResult } from "@/lib/actions/types";

export async function setUserActiveAction(userId: string, active: boolean): Promise<ActionResult> {
  const admin = await requireAdmin();
  const ipAddress = await getClientIp();

  if (!active && userId === admin.id) {
    return { success: false, error: "You can't deactivate your own account." };
  }

  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) return { success: false, error: "User not found." };

  if (!active && target.role === "admin") {
    const otherActiveAdmins = await db.user.count({
      where: { role: "admin", active: true, id: { not: userId } },
    });
    if (otherActiveAdmins === 0) {
      return { success: false, error: "Can't deactivate the last active admin account." };
    }
  }

  await db.user.update({ where: { id: userId }, data: { active } });
  if (!active) await revokeAllSessionsForUser(userId);

  await logAudit({
    actorUserId: admin.id,
    action: active ? "user.activate" : "user.deactivate",
    resourceType: "User",
    resourceId: userId,
    ipAddress,
    metadata: { userEmail: target.email },
  });

  revalidatePath("/admin/users");
  return { success: true };
}
