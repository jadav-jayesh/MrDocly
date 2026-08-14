"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/guards";
import { revokeAllSessionsForUser } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { logAudit } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/request-info";
import type { ActionResult } from "@/lib/actions/types";

const TEMP_PASSWORD_CHARS = {
  lower: "abcdefghjkmnpqrstuvwxyz", // no i/l/o — visually ambiguous when read aloud over a call
  upper: "ABCDEFGHJKMNPQRSTUVWXYZ",
  digit: "23456789", // no 0/1
};

/** A random temp password that already satisfies `passwordSchema` (min 10, mixed case, a digit) — admin reads it out or shares it out-of-band, user is expected to change it after logging in. */
function generateTempPassword(): string {
  const pick = (chars: string) => chars[randomInt(chars.length)];
  const required = [pick(TEMP_PASSWORD_CHARS.lower), pick(TEMP_PASSWORD_CHARS.upper), pick(TEMP_PASSWORD_CHARS.digit)];
  const all = TEMP_PASSWORD_CHARS.lower + TEMP_PASSWORD_CHARS.upper + TEMP_PASSWORD_CHARS.digit;
  const rest = Array.from({ length: 9 }, () => pick(all));
  return [...required, ...rest].sort(() => randomInt(2) - 0.5).join("");
}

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

/**
 * "Forgot password" without an email service: admin generates a fresh temp
 * password and shares it with the user out-of-band (call/WhatsApp/etc — the
 * plaintext is returned to the admin exactly once here, never stored,
 * never logged). Every existing session for that account is killed, same
 * as a self-service password change but for all sessions, not just others'
 * — the account owner didn't initiate this, so nothing they're currently
 * doing should be trusted to continue.
 */
export async function adminResetPasswordAction(
  userId: string,
): Promise<{ success: true; tempPassword: string } | { success: false; error: string }> {
  const admin = await requireAdmin();
  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) return { success: false, error: "User not found." };

  const tempPassword = generateTempPassword();
  const passwordHash = await hashPassword(tempPassword);

  await db.user.update({ where: { id: userId }, data: { passwordHash } });
  await revokeAllSessionsForUser(userId);

  await logAudit({
    actorUserId: admin.id,
    action: "user.password_reset",
    resourceType: "User",
    resourceId: userId,
    ipAddress: await getClientIp(),
    metadata: { userEmail: target.email },
  });

  return { success: true, tempPassword };
}
