"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { isAssignableSpecialty } from "@/lib/data/specialties";
import { requireAdmin } from "@/lib/auth/guards";
import { logAudit } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/request-info";
import { rejectDoctorSchema } from "@/lib/validation/doctors";
import { adminDoctorProfileSchema } from "@/lib/validation/profile";
import { doctorCommissionSchema } from "@/lib/validation/settings";
import type { ActionResult } from "@/lib/actions/types";

/**
 * Both actions only transition a doctor out of "pending" — verifying an
 * already-verified doctor (or rejecting an already-rejected one) is a
 * no-op guarded server-side, not just hidden in the UI, so a stale tab or
 * a replayed request can't double-fire a decision or overwrite a
 * `reviewedById` that a different admin already set.
 */

export async function verifyDoctorAction(doctorId: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  const ipAddress = await getClientIp();

  const doctor = await db.doctor.findUnique({ where: { id: doctorId }, include: { user: true } });
  if (!doctor) return { success: false, error: "Doctor not found." };
  if (doctor.verificationStatus !== "pending") {
    return { success: false, error: "This doctor isn't pending review anymore." };
  }

  await db.doctor.update({
    where: { id: doctorId },
    data: {
      verificationStatus: "verified",
      verifiedAt: new Date(),
      reviewedAt: new Date(),
      reviewedById: admin.id,
      rejectionReason: null,
    },
  });

  await logAudit({
    actorUserId: admin.id,
    action: "doctor.verify",
    resourceType: "Doctor",
    resourceId: doctorId,
    ipAddress,
    metadata: { doctorName: doctor.user.name },
  });

  revalidatePath("/admin/users");
  revalidatePath(`/admin/doctors/${doctorId}`);
  revalidatePath("/admin");
  return { success: true };
}

/**
 * Same fields and validation as the doctor's own `updateProfileAction`
 * (src/lib/actions/profile.ts), plus the login email — admin support editing
 * a doctor's details (fee typo, clinic address change, wrong email captured
 * at onboarding) on their behalf. Deliberately doesn't touch the photo —
 * that stays doctor-only for now.
 *
 * The email lives here rather than in a card of its own so that one Save
 * covers everything on the page; the doctor's own form never renders the
 * field, which is why the schema is the admin-only extension.
 *
 * Sessions are deliberately left alive on an email change: the account owner
 * is unchanged, only the string they type at the login form is, so revoking
 * would interrupt a live consultation for no security gain. The separate
 * `user.email_change` audit row is what makes the change accountable.
 */
export async function adminUpdateDoctorProfileAction(doctorId: string, input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = adminDoctorProfileSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { success: false, error: "Check the highlighted fields.", fieldErrors };
  }
  const data = parsed.data;

  const doctor = await db.doctor.findUnique({ where: { id: doctorId }, include: { user: true } });
  if (!doctor) return { success: false, error: "Doctor not found." };

  // The catalogue is a table now, so membership can't be a zod enum — see
  // specialtyField in src/lib/validation/fields.ts. This is the other half
  // of that check, and the only one that is actually a boundary.
  if (!(await isAssignableSpecialty(data.specialty, doctor.specialty))) {
    return { success: false, error: "Check the highlighted fields.", fieldErrors: { specialty: "Choose a specialty" } };
  }

  const emailChanged = data.email !== doctor.user.email;
  if (emailChanged) {
    // Checked here as well as by the unique constraint so a taken address
    // reaches the admin as a field error, not a raw Prisma P2002.
    const clash = await db.user.findUnique({ where: { email: data.email } });
    if (clash) {
      return {
        success: false,
        error: "That email is already registered.",
        fieldErrors: { email: "Already registered to another account." },
      };
    }
  }

  await db.$transaction([
    db.user.update({ where: { id: doctor.userId }, data: { name: data.name, email: data.email } }),
    db.doctor.update({
      where: { id: doctorId },
      data: {
        specialty: data.specialty,
        qualification: data.qualification,
        registrationNumber: data.registrationNumber,
        city: data.city,
        clinicName: data.clinicName || null,
        yearsExperience: data.yearsExperience,
        consultationFee: data.consultationFee,
        languages: JSON.stringify(data.languages),
        about: data.about || null,
        availability: JSON.stringify(data.availability),
      },
    }),
  ]);

  const ipAddress = await getClientIp();
  await logAudit({
    actorUserId: admin.id,
    action: "doctor.profile_update",
    resourceType: "Doctor",
    resourceId: doctorId,
    ipAddress,
    metadata: { doctorName: doctor.user.name },
  });

  // A login-identity change gets its own row rather than hiding inside a
  // profile edit — and records both addresses, since the old one is the only
  // thing tying this account to its earlier audit rows.
  if (emailChanged) {
    await logAudit({
      actorUserId: admin.id,
      action: "user.email_change",
      resourceType: "User",
      resourceId: doctor.userId,
      ipAddress,
      metadata: { from: doctor.user.email, to: data.email, doctorName: doctor.user.name },
    });
  }

  revalidatePath(`/admin/doctors/${doctorId}`);
  revalidatePath("/admin/users");
  return { success: true };
}

export async function rejectDoctorAction(input: unknown): Promise<ActionResult> {
  const parsed = rejectDoctorSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Check the reason field." };
  }
  const { doctorId, reason } = parsed.data;

  const admin = await requireAdmin();
  const ipAddress = await getClientIp();

  const doctor = await db.doctor.findUnique({ where: { id: doctorId }, include: { user: true } });
  if (!doctor) return { success: false, error: "Doctor not found." };
  if (doctor.verificationStatus !== "pending") {
    return { success: false, error: "This doctor isn't pending review anymore." };
  }

  await db.doctor.update({
    where: { id: doctorId },
    data: {
      verificationStatus: "rejected",
      rejectionReason: reason,
      reviewedAt: new Date(),
      reviewedById: admin.id,
    },
  });

  await logAudit({
    actorUserId: admin.id,
    action: "doctor.reject",
    resourceType: "Doctor",
    resourceId: doctorId,
    ipAddress,
    metadata: { doctorName: doctor.user.name, reason },
  });

  revalidatePath("/admin/users");
  revalidatePath(`/admin/doctors/${doctorId}`);
  revalidatePath("/admin");
  return { success: true };
}

/**
 * Sets — or clears — this doctor's platform commission override.
 *
 * An empty `commissionPercent` clears the override so the doctor falls back
 * to `PlatformSettings.defaultCommissionPercent`; `0` is a real negotiated
 * zero-commission rate and is stored as such. Only ever affects FUTURE
 * payments: captured ones carry their own snapshot (see
 * `Appointment.commissionPercent`).
 */
export async function setDoctorCommissionAction(input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = doctorCommissionSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { success: false, error: "Check the highlighted fields.", fieldErrors };
  }
  const { doctorId, commissionPercent } = parsed.data;
  const nextPercent = commissionPercent === "" ? null : commissionPercent;

  const doctor = await db.doctor.findUnique({ where: { id: doctorId }, include: { user: true } });
  if (!doctor) return { success: false, error: "Doctor not found." };

  await db.doctor.update({ where: { id: doctorId }, data: { commissionPercent: nextPercent } });

  await logAudit({
    actorUserId: admin.id,
    action: "doctor.commission_update",
    resourceType: "Doctor",
    resourceId: doctorId,
    ipAddress: await getClientIp(),
    metadata: {
      doctorName: doctor.user.name,
      from: doctor.commissionPercent,
      to: nextPercent,
    },
  });

  revalidatePath(`/admin/doctors/${doctorId}`);
  revalidatePath("/admin/settings");
  return { success: true };
}
