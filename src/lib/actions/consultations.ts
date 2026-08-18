"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireDoctor } from "@/lib/auth/guards";
import { logAudit } from "@/lib/auth/audit";
import { recordAppointmentEvent } from "@/lib/data/appointment-events";
import { getClientIp } from "@/lib/request-info";
import { consultationSchema } from "@/lib/validation/consultation";
import { requestPatientReview } from "@/lib/review-request";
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

  const [, updatedAppointment] = await db.$transaction([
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

  await recordAppointmentEvent({
    appointmentId,
    type: "completed",
    actor: "doctor",
    actorUserId: user.id,
  });

  await logAudit({
    actorUserId: user.id,
    action: "consultation.complete",
    resourceType: "Consultation",
    resourceId: consultation.id,
    ipAddress,
  });

  // Fire-and-forget: only a WhatsApp booking has a patientPhone to send a
  // rating request to. Never blocks/fails the completion itself — a WhatsApp
  // API hiccup here shouldn't stop the doctor from finishing their charting.
  if (updatedAppointment.source === "whatsapp") {
    requestPatientReview(updatedAppointment, user.name).catch((err) =>
      console.error("Failed to send post-visit review request:", err),
    );
  }

  revalidatePath("/dashboard/queue");
  revalidatePath("/dashboard/patients");
  revalidatePath("/dashboard/consultations");
  revalidatePath("/dashboard");
  return { success: true };
}
