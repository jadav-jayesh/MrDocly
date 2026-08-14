import "server-only";
import { db } from "@/lib/db";
import { getDayRange } from "@/lib/date";

export async function getQueue(doctorId: string) {
  const scheduledFor = getDayRange();

  const [current, next, completedCount, totalCount] = await Promise.all([
    db.appointment.findFirst({
      where: { doctorId, scheduledFor, status: "in_consultation" },
    }),
    db.appointment.findMany({
      where: { doctorId, scheduledFor, status: "confirmed" },
      orderBy: { scheduledFor: "asc" },
    }),
    db.appointment.count({ where: { doctorId, scheduledFor, status: "completed" } }),
    db.appointment.count({
      where: { doctorId, scheduledFor, status: { in: ["confirmed", "in_consultation", "completed"] } },
    }),
  ]);

  return { current, next, completedCount, totalCount };
}
