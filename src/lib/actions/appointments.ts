"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireDoctor } from "@/lib/auth/guards";
import { logAudit } from "@/lib/auth/audit";
import { recordAppointmentEvent } from "@/lib/data/appointment-events";
import { initiateRefundIfPaid } from "@/lib/refunds";
import { getClientIp } from "@/lib/request-info";
import type { ActionResult } from "@/lib/actions/types";

/**
 * Every mutation here starts the same way: confirm the session (again —
 * middleware already tried, this is the check that actually counts), then
 * confirm the appointment being touched *belongs to this doctor*.
 * `requireDoctor()` alone answers "is this a logged-in, verified doctor";
 * it says nothing about whether appointment #123 is theirs. Skipping the
 * ownership check would let any verified doctor cancel or complete any
 * other doctor's appointments just by guessing/enumerating IDs — a classic
 * IDOR (insecure direct object reference), and the single most common real-
 * world authorization bug in exactly this kind of "resource belongs to the
 * logged-in user" pattern.
 */
async function loadOwnedAppointment(appointmentId: string, doctorId: string) {
  const appointment = await db.appointment.findUnique({ where: { id: appointmentId } });
  if (!appointment || appointment.doctorId !== doctorId) return null;
  return appointment;
}

export async function startConsultationAction(appointmentId: string): Promise<ActionResult> {
  const user = await requireDoctor();
  const appointment = await loadOwnedAppointment(appointmentId, user.doctorId);
  if (!appointment) return { success: false, error: "Appointment not found." };

  const ipAddress = await getClientIp();

  await db.$transaction([
    db.appointment.update({ where: { id: appointmentId }, data: { status: "in_consultation" } }),
    db.consultation.upsert({
      where: { appointmentId },
      create: { appointmentId, doctorId: user.doctorId, status: "draft" },
      update: {},
    }),
  ]);

  await recordAppointmentEvent({
    appointmentId,
    type: "consultation_started",
    actor: "doctor",
    actorUserId: user.id,
  });

  await logAudit({
    actorUserId: user.id,
    action: "consultation.start",
    resourceType: "Appointment",
    resourceId: appointmentId,
    ipAddress,
  });

  revalidatePath("/dashboard/queue");
  revalidatePath("/dashboard/patients");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function cancelAppointmentAction(appointmentId: string): Promise<ActionResult> {
  const user = await requireDoctor();
  const appointment = await loadOwnedAppointment(appointmentId, user.doctorId);
  if (!appointment) return { success: false, error: "Appointment not found." };

  await db.appointment.update({ where: { id: appointmentId }, data: { status: "cancelled" } });

  // The patient paid for a visit that is no longer happening — give the money
  // back. `initiateRefundIfPaid` self-skips unless paymentStatus is "paid"
  // with no refund already in flight, and never throws: PhonePe failing must
  // not undo a cancellation the doctor already made. Until now this ran only
  // on the WhatsApp reschedule path, so a doctor-side cancellation quietly
  // left the platform holding the fee.
  const withDoctor = await db.appointment.findUnique({
    where: { id: appointmentId },
    include: { doctor: { include: { user: true } } },
  });
  if (withDoctor) await initiateRefundIfPaid(withDoctor);

  await recordAppointmentEvent({
    appointmentId,
    type: "cancelled",
    actor: "doctor",
    actorUserId: user.id,
  });

  await logAudit({
    actorUserId: user.id,
    action: "appointment.cancel",
    resourceType: "Appointment",
    resourceId: appointmentId,
    ipAddress: await getClientIp(),
  });

  revalidatePath("/dashboard/queue");
  revalidatePath("/dashboard/patients");
  revalidatePath("/dashboard");
  return { success: true };
}

/** Moves a patient to the front of today's queue — "present this patient
 * out of turn" — by pulling their scheduled time earlier than everyone
 * still waiting. */
export async function presentPatientAction(appointmentId: string): Promise<ActionResult> {
  const user = await requireDoctor();
  const appointment = await loadOwnedAppointment(appointmentId, user.doctorId);
  if (!appointment) return { success: false, error: "Appointment not found." };

  const earliest = await db.appointment.findFirst({
    where: { doctorId: user.doctorId, status: "confirmed" },
    orderBy: { scheduledFor: "asc" },
  });

  const newTime = earliest
    ? new Date(earliest.scheduledFor.getTime() - 60_000)
    : new Date();

  await db.appointment.update({ where: { id: appointmentId }, data: { scheduledFor: newTime } });
  // Recorded because this rewrites `scheduledFor` — without a row here the
  // patient's history shows a slot time that silently differs from the one
  // they were told, with nothing to explain it.
  await recordAppointmentEvent({
    appointmentId,
    type: "queue_reordered",
    actor: "doctor",
    actorUserId: user.id,
    detail: { fromScheduledFor: appointment.scheduledFor, toScheduledFor: newTime, reason: "presented" },
  });
  await logAudit({
    actorUserId: user.id,
    action: "queue.present",
    resourceType: "Appointment",
    resourceId: appointmentId,
    ipAddress: await getClientIp(),
  });

  revalidatePath("/dashboard/queue");
  return { success: true };
}

/** Sends a patient to the back of today's queue. */
export async function skipPatientAction(appointmentId: string): Promise<ActionResult> {
  const user = await requireDoctor();
  const appointment = await loadOwnedAppointment(appointmentId, user.doctorId);
  if (!appointment) return { success: false, error: "Appointment not found." };

  const latest = await db.appointment.findFirst({
    where: { doctorId: user.doctorId, status: "confirmed" },
    orderBy: { scheduledFor: "desc" },
  });

  const newTime = latest ? new Date(latest.scheduledFor.getTime() + 60_000) : new Date();

  await db.appointment.update({ where: { id: appointmentId }, data: { scheduledFor: newTime } });
  await recordAppointmentEvent({
    appointmentId,
    type: "queue_reordered",
    actor: "doctor",
    actorUserId: user.id,
    detail: { fromScheduledFor: appointment.scheduledFor, toScheduledFor: newTime, reason: "skipped" },
  });
  await logAudit({
    actorUserId: user.id,
    action: "queue.skip",
    resourceType: "Appointment",
    resourceId: appointmentId,
    ipAddress: await getClientIp(),
  });

  revalidatePath("/dashboard/queue");
  return { success: true };
}

/** Calls the next confirmed patient into consultation. */
export async function callNextPatientAction(): Promise<ActionResult> {
  const user = await requireDoctor();

  const next = await db.appointment.findFirst({
    where: { doctorId: user.doctorId, status: "confirmed" },
    orderBy: { scheduledFor: "asc" },
  });
  if (!next) return { success: false, error: "No one is waiting." };

  return startConsultationAction(next.id);
}
