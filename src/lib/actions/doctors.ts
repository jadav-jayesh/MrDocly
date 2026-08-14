"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/guards";
import { logAudit } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/request-info";
import { rejectDoctorSchema } from "@/lib/validation/doctors";
import { profileSchema } from "@/lib/validation/profile";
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
 * (src/lib/actions/profile.ts) — admin support editing a doctor's
 * professional details (fee typo, clinic address change, etc.) on their
 * behalf. Deliberately doesn't touch the photo — that stays doctor-only
 * for now.
 */
export async function adminUpdateDoctorProfileAction(doctorId: string, input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Check the highlighted fields." };
  }
  const data = parsed.data;

  const doctor = await db.doctor.findUnique({ where: { id: doctorId }, include: { user: true } });
  if (!doctor) return { success: false, error: "Doctor not found." };

  await db.$transaction([
    db.user.update({ where: { id: doctor.userId }, data: { name: data.name } }),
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

  await logAudit({
    actorUserId: admin.id,
    action: "doctor.profile_update",
    resourceType: "Doctor",
    resourceId: doctorId,
    ipAddress: await getClientIp(),
    metadata: { doctorName: doctor.user.name },
  });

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
