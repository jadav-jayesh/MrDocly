import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { getDayRange } from "@/lib/date";

const ACTIVE_STATUSES = ["requested", "confirmed", "in_consultation", "payment_pending"];

export async function getTodaysPatients(doctorId: string, statusFilter: string) {
  const where: Prisma.AppointmentWhereInput = {
    doctorId,
    scheduledFor: getDayRange(),
  };

  if (statusFilter === "active") where.status = { in: ACTIVE_STATUSES };
  else if (statusFilter !== "all") where.status = statusFilter;

  return db.appointment.findMany({
    where,
    orderBy: { scheduledFor: "asc" },
  });
}
