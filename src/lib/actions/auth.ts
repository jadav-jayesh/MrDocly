"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isAssignableSpecialty } from "@/lib/data/specialties";
import { hashPassword, verifyPassword, getDummyHash } from "@/lib/auth/password";
import { createSession, destroyCurrentSession, revokeOtherSessionsForCurrentUser } from "@/lib/auth/session";
import { requireRole } from "@/lib/auth/guards";
import { checkLoginRateLimit, recordLoginAttempt } from "@/lib/auth/rate-limit";
import { logAudit } from "@/lib/auth/audit";
import { getClientIp, getUserAgent } from "@/lib/request-info";
import { loginSchema, registerSchema, changePasswordSchema } from "@/lib/validation/auth";
import { defaultDoctorAvatar } from "@/lib/avatar";
import type { ActionResult } from "@/lib/actions/types";

const GENERIC_LOGIN_ERROR = "That email and password combination doesn't match our records.";

export async function loginAction(input: unknown): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Check the highlighted fields." };
  }
  const { email, password } = parsed.data;
  const ipAddress = await getClientIp();

  const limit = await checkLoginRateLimit(email, ipAddress);
  if (!limit.allowed) {
    return {
      success: false,
      error: "Too many attempts. Wait 15 minutes and try again.",
    };
  }

  const user = await db.user.findUnique({
    where: { email },
    include: { doctor: true },
  });

  // Both branches hash something, at the same cost, so "no such user" and
  // "wrong password" take indistinguishable time — see src/lib/auth/password.ts.
  const validPassword = user
    ? await verifyPassword(user.passwordHash, password)
    : await verifyPassword(await getDummyHash(), password);

  // Deliberately no `role !== "..."` check here — this is a single shared
  // login for every role. Any active user with correct credentials
  // succeeds; the post-login redirect below (and the route guards in
  // src/lib/auth/guards.ts) are what actually separate admin from doctor.
  if (!user || !validPassword || !user.active) {
    await recordLoginAttempt(email, ipAddress, false);
    return { success: false, error: GENERIC_LOGIN_ERROR };
  }

  await recordLoginAttempt(email, ipAddress, true);
  await createSession(user.id, { ipAddress, userAgent: await getUserAgent() });
  await logAudit({
    actorUserId: user.id,
    action: "login",
    resourceType: "User",
    resourceId: user.id,
    ipAddress,
  });

  if (user.role === "admin") {
    redirect("/admin");
  }
  if (user.doctor?.verificationStatus === "verified") {
    redirect("/dashboard");
  }
  redirect("/pending-verification");
}

export async function registerAction(input: unknown): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { success: false, error: "Check the highlighted fields.", fieldErrors };
  }

  const data = parsed.data;

  // The catalogue is a table now, so membership can't be a zod enum — see
  // specialtyField in src/lib/validation/fields.ts. This is the other half
  // of that check, and the only one that is actually a boundary.
  if (!(await isAssignableSpecialty(data.specialty))) {
    return { success: false, error: "Check the highlighted fields.", fieldErrors: { specialty: "Choose a specialty" } };
  }

  const existing = await db.user.findUnique({ where: { email: data.email } });
  if (existing) {
    return {
      success: false,
      error: "An account with this email already exists.",
      fieldErrors: { email: "Already registered — try logging in instead." },
    };
  }

  const passwordHash = await hashPassword(data.password);
  const ipAddress = await getClientIp();

  const user = await db.user.create({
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
          verificationStatus: "pending",
          photoUrl: defaultDoctorAvatar(data.name),
        },
      },
    },
  });

  await logAudit({
    actorUserId: user.id,
    action: "register",
    resourceType: "User",
    resourceId: user.id,
    ipAddress,
  });

  await createSession(user.id, { ipAddress, userAgent: await getUserAgent() });
  redirect("/pending-verification");
}

export async function logoutAction() {
  await destroyCurrentSession();
  redirect("/login");
}

/** Self-service password change — works for both roles, since login is shared. */
export async function changePasswordAction(input: unknown): Promise<ActionResult> {
  const user = await requireRole(["admin", "doctor"]);
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { success: false, error: "Check the highlighted fields.", fieldErrors };
  }
  const { currentPassword, newPassword } = parsed.data;

  const dbUser = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  const validPassword = await verifyPassword(dbUser.passwordHash, currentPassword);
  if (!validPassword) {
    return {
      success: false,
      error: "Check the highlighted fields.",
      fieldErrors: { currentPassword: "That's not your current password." },
    };
  }

  const passwordHash = await hashPassword(newPassword);
  await db.user.update({ where: { id: user.id }, data: { passwordHash } });
  await revokeOtherSessionsForCurrentUser(user.id);

  await logAudit({
    actorUserId: user.id,
    action: "password.change",
    resourceType: "User",
    resourceId: user.id,
    ipAddress: await getClientIp(),
  });

  return { success: true };
}
