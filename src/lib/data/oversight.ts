import "server-only";
import { db } from "@/lib/db";

export async function getAppointments(statusFilter: string) {
  const where = statusFilter === "all" ? {} : { status: statusFilter };
  return db.appointment.findMany({
    where,
    include: { doctor: { include: { user: true } } },
    orderBy: { scheduledFor: "desc" },
    take: 100,
  });
}

export async function getConsultations(statusFilter: string) {
  const where = statusFilter === "all" ? {} : { status: statusFilter };
  return db.consultation.findMany({
    where,
    include: { doctor: { include: { user: true } }, appointment: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}
