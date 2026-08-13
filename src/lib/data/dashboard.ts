import "server-only";
import { db } from "@/lib/db";

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}
function endOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

export async function getDashboardStats(doctorId: string, date: Date) {
  const where = {
    doctorId,
    scheduledFor: { gte: startOfDay(date), lte: endOfDay(date) },
  };

  const [total, completed, inConsultation, pending] = await Promise.all([
    db.appointment.count({ where }),
    db.appointment.count({ where: { ...where, status: "completed" } }),
    db.appointment.count({ where: { ...where, status: "in_consultation" } }),
    db.appointment.count({
      where: { ...where, status: { in: ["requested", "confirmed", "payment_pending"] } },
    }),
  ]);

  return { total, completed, inConsultation, pending };
}

export async function getUpcomingAppointments(doctorId: string, date: Date, limit = 5) {
  return db.appointment.findMany({
    where: {
      doctorId,
      scheduledFor: { gte: startOfDay(date), lte: endOfDay(date) },
      status: { in: ["confirmed", "requested"] },
    },
    orderBy: { scheduledFor: "asc" },
    take: limit,
  });
}
