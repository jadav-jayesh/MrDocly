import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";

export const OVERSIGHT_PAGE_SIZE = 20;

export async function getAppointments(statusFilter: string, page = 1, q = "") {
  const where: Prisma.AppointmentWhereInput = {
    ...(statusFilter === "all" ? {} : { status: statusFilter }),
    ...(q
      ? { OR: [{ patientName: { contains: q } }, { doctor: { user: { name: { contains: q } } } }] }
      : {}),
  };

  const [appointments, total] = await Promise.all([
    db.appointment.findMany({
      where,
      include: { doctor: { include: { user: true } } },
      orderBy: { scheduledFor: "desc" },
      skip: (page - 1) * OVERSIGHT_PAGE_SIZE,
      take: OVERSIGHT_PAGE_SIZE,
    }),
    db.appointment.count({ where }),
  ]);

  return { appointments, total };
}

export async function getConsultations(statusFilter: string, page = 1, q = "") {
  const where: Prisma.ConsultationWhereInput = {
    ...(statusFilter === "all" ? {} : { status: statusFilter }),
    ...(q
      ? {
          OR: [
            { appointment: { patientName: { contains: q } } },
            { doctor: { user: { name: { contains: q } } } },
          ],
        }
      : {}),
  };

  const [consultations, total] = await Promise.all([
    db.consultation.findMany({
      where,
      include: { doctor: { include: { user: true } }, appointment: true },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * OVERSIGHT_PAGE_SIZE,
      take: OVERSIGHT_PAGE_SIZE,
    }),
    db.consultation.count({ where }),
  ]);

  return { consultations, total };
}
