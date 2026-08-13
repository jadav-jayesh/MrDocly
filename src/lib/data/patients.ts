import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";

function todayRange() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { gte: start, lte: end };
}

const ACTIVE_STATUSES = ["requested", "confirmed", "in_consultation", "payment_pending"];

export async function getTodaysPatients(doctorId: string, statusFilter: string) {
  const where: Prisma.AppointmentWhereInput = {
    doctorId,
    scheduledFor: todayRange(),
  };

  if (statusFilter === "active") where.status = { in: ACTIVE_STATUSES };
  else if (statusFilter !== "all") where.status = statusFilter;

  return db.appointment.findMany({
    where,
    orderBy: { scheduledFor: "asc" },
  });
}
