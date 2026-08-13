import "server-only";
import { db } from "@/lib/db";

function todayRange() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { gte: start, lte: end };
}

export async function getQueue(doctorId: string) {
  const scheduledFor = todayRange();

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
