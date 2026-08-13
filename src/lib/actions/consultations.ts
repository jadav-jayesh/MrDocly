"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireDoctor } from "@/lib/auth/guards";
import { logAudit } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/request-info";
import { consultationSchema } from "@/lib/validation/consultation";
import type { ActionResult } from "@/lib/actions/types";

async function loadOwnedConsultation(appointmentId: string, doctorId: string) {
  const consultation = await db.consultation.findUnique({ where: { appointmentId } });
  if (!consultation || consultation.doctorId !== doctorId) return null;
  return consultation;
}

export async function saveConsultationDraftAction(
  appointmentId: string,
  input: unknown,
): Promise<ActionResult> {
  const user = await requireDoctor();
  const consultation = await loadOwnedConsultation(appointmentId, user.doctorId);
  if (!consultation) return { success: false, error: "Consultation not found." };

  const parsed = consultationSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Check the highlighted fields." };

  await db.consultation.update({
    where: { appointmentId },
    data: {
      ...parsed.data,
      prescription: JSON.stringify(parsed.data.prescription),
    },
  });

  revalidatePath(`/dashboard/consultation/${appointmentId}`);
  return { success: true };
}

export async function completeConsultationAction(
  appointmentId: string,
  input: unknown,
): Promise<ActionResult> {
  const user = await requireDoctor();
  const consultation = await loadOwnedConsultation(appointmentId, user.doctorId);
  if (!consultation) return { success: false, error: "Consultation not found." };

  const parsed = consultationSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Check the highlighted fields." };

  const ipAddress = await getClientIp();

  await db.$transaction([
    db.consultation.update({
      where: { appointmentId },
      data: {
        ...parsed.data,
        prescription: JSON.stringify(parsed.data.prescription),
        status: "completed",
        completedAt: new Date(),
      },
    }),
    db.appointment.update({ where: { id: appointmentId }, data: { status: "completed" } }),
  ]);

  await logAudit({
    actorUserId: user.id,
    action: "consultation.complete",
    resourceType: "Consultation",
    resourceId: consultation.id,
    ipAddress,
  });

  revalidatePath("/dashboard/queue");
  revalidatePath("/dashboard/patients");
  revalidatePath("/dashboard/consultations");
  revalidatePath("/dashboard");
  return { success: true };
}
