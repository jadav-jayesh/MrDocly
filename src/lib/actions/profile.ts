"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { isAssignableSpecialty } from "@/lib/data/specialties";
import { requireDoctorAccount } from "@/lib/auth/guards";
import { logAudit } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/request-info";
import { profileSchema } from "@/lib/validation/profile";
import type { ActionResult } from "@/lib/actions/types";

export async function updateProfileAction(input: unknown): Promise<ActionResult> {
  const user = await requireDoctorAccount();
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Check the highlighted fields." };
  }
  const data = parsed.data;

  // The catalogue is a table now, so membership can't be a zod enum — see
  // specialtyField in src/lib/validation/fields.ts. This is the other half
  // of that check, and the only one that is actually a boundary.
  const doctor = await db.doctor.findUniqueOrThrow({ where: { id: user.doctorId }, select: { specialty: true } });
  if (!(await isAssignableSpecialty(data.specialty, doctor.specialty))) {
    return { success: false, error: "Check the highlighted fields.", fieldErrors: { specialty: "Choose a specialty" } };
  }

  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { name: data.name } }),
    db.doctor.update({
      where: { id: user.doctorId },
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
    actorUserId: user.id,
    action: "profile.update",
    resourceType: "Doctor",
    resourceId: user.doctorId,
    ipAddress: await getClientIp(),
  });

  revalidatePath("/dashboard/profile");
  return { success: true };
}
