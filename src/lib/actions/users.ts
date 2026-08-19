"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { isAssignableSpecialty } from "@/lib/data/specialties";
import { requireAdmin } from "@/lib/auth/guards";
import { revokeAllSessionsForUser } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { logAudit } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/request-info";
import { addDoctorSchema, adminProfileSchema, inviteAdminSchema } from "@/lib/validation/users";
import { defaultDoctorAvatar } from "@/lib/avatar";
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

/**
 * Creates a second (third, …) admin account.
 *
 * Until this commit the only way to get another admin was a manual DB
 * insert — `/register` hardcodes `role: "doctor"` and the seed makes
 * exactly one admin. That left a real lockout hole: `setUserActiveAction`
 * correctly refuses to deactivate the last active admin, but a single admin
 * who loses their password has nobody left who can reset it.
 *
 * Same temp-password mechanism as `adminResetPasswordAction` — the
 * plaintext is returned to the inviting admin exactly once, never stored,
 * never logged, and shared out-of-band.
 */
export async function inviteAdminAction(
  input: unknown,
): Promise<
  | { success: true; tempPassword: string }
  | { success: false; error: string; fieldErrors?: Record<string, string> }
> {
  const admin = await requireAdmin();
  const parsed = inviteAdminSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { success: false, error: "Check the highlighted fields.", fieldErrors };
  }
  const { name, email } = parsed.data;

  // Checked here as well as by the unique constraint: a doctor already
  // holding this email must surface as a field error on the form, not as a
  // raw Prisma P2002 the admin can't act on.
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    return {
      success: false,
      error: "That email is already registered.",
      fieldErrors: { email: "Already registered — every account needs its own email." },
    };
  }

  const tempPassword = generateTempPassword();
  const passwordHash = await hashPassword(tempPassword);

  const created = await db.user.create({
    data: { name, email, passwordHash, role: "admin" },
  });

  await logAudit({
    actorUserId: admin.id,
    action: "user.invite_admin",
    resourceType: "User",
    resourceId: created.id,
    ipAddress: await getClientIp(),
    metadata: { userEmail: email, userName: name },
  });

  revalidatePath("/admin/users");
  return { success: true, tempPassword };
}

/**
 * Creates a doctor account directly, for the doctor who is onboarded over a
 * phone call instead of finding /register themselves. Until now `/register`
 * was the only path that could produce a doctor at all, so an admin could
 * verify, reject, and deactivate doctors but never add one.
 *
 * Created already `verified` — an admin filling this form in IS the vetting
 * step that `verifyDoctorAction` otherwise records, and leaving it `pending`
 * would mean the admin has to go verify an account they just created by hand
 * before the doctor can sign in. `reviewedById` still points at the creating
 * admin so the decision has an owner, and the audit row records both facts.
 *
 * Temp password mechanism is `inviteAdminAction`'s: returned to the admin
 * exactly once, never stored, never logged, shared out-of-band.
 */
export async function addDoctorAction(
  input: unknown,
): Promise<
  | { success: true; tempPassword: string }
  | { success: false; error: string; fieldErrors?: Record<string, string> }
> {
  const admin = await requireAdmin();
  const parsed = addDoctorSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { success: false, error: "Check the highlighted fields.", fieldErrors };
  }

  // The catalogue is a table now, so membership can't be a zod enum — see
  // specialtyField in src/lib/validation/fields.ts. This is the other half
  // of that check, and the only one that is actually a boundary.
  if (!(await isAssignableSpecialty(parsed.data.specialty))) {
    return { success: false, error: "Check the highlighted fields.", fieldErrors: { specialty: "Choose a specialty" } };
  }
  const data = parsed.data;

  // Same reason as inviteAdminAction: a duplicate has to reach the admin as a
  // field error, not as a raw Prisma P2002.
  const existing = await db.user.findUnique({ where: { email: data.email } });
  if (existing) {
    return {
      success: false,
      error: "That email is already registered.",
      fieldErrors: { email: "Already registered — every account needs its own email." },
    };
  }

  const tempPassword = generateTempPassword();
  const passwordHash = await hashPassword(tempPassword);
  const now = new Date();

  const created = await db.user.create({
    data: {
      name: data.name,
      email: data.email,
      passwordHash,
      role: "doctor",
      doctor: {
        create: {
          specialty: data.specialty,
          qualification: data.qualification,
          registrationNumber: data.registrationNumber,
          city: data.city,
          yearsExperience: data.yearsExperience,
          consultationFee: data.consultationFee,
          verificationStatus: "verified",
          verifiedAt: now,
          reviewedAt: now,
          reviewedById: admin.id,
          photoUrl: defaultDoctorAvatar(data.name),
        },
      },
    },
  });

  await logAudit({
    actorUserId: admin.id,
    action: "user.add_doctor",
    resourceType: "User",
    resourceId: created.id,
    ipAddress: await getClientIp(),
    metadata: {
      userEmail: data.email,
      doctorName: data.name,
      specialty: data.specialty,
      // Records that no separate doctor.verify row will ever exist for this
      // account — the creation was the decision.
      verifiedOnCreate: true,
    },
  });

  revalidatePath("/admin/users");
  return { success: true, tempPassword };
}

/**
 * An admin editing their own name/email. The doctor equivalent is
 * `updateProfileAction`; admins had no self-service path at all, so an
 * admin couldn't correct a typo in their own name.
 *
 * Deliberately can't change `role` or `active` — those stay in the
 * user-management table, where the last-active-admin guard lives.
 */
export async function updateOwnProfileAction(input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = adminProfileSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { success: false, error: "Check the highlighted fields.", fieldErrors };
  }
  const { name, email } = parsed.data;

  if (email !== admin.email) {
    const clash = await db.user.findUnique({ where: { email } });
    if (clash) {
      return {
        success: false,
        error: "That email is already registered.",
        fieldErrors: { email: "Already registered to another account." },
      };
    }
  }

  await db.user.update({ where: { id: admin.id }, data: { name, email } });

  await logAudit({
    actorUserId: admin.id,
    action: "user.self_profile_update",
    resourceType: "User",
    resourceId: admin.id,
    // The email is the login identity — recording the change means a later
    // "who is this account?" is answerable from the log alone.
    metadata: { from: admin.email, to: email, name },
    ipAddress: await getClientIp(),
  });

  // The header renders the name/email on every admin screen, so the whole
  // segment's layout has to re-render, not just this page.
  revalidatePath("/admin", "layout");
  return { success: true };
}
