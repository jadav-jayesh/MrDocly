import "server-only";
import { db } from "@/lib/db";
import { getDayRange } from "@/lib/date";

export async function getDashboardStats(doctorId: string, date: Date) {
  const where = {
    doctorId,
    scheduledFor: getDayRange(date),
  };

  const [total, completed, inConsultation, pending, revenue, doctor] = await Promise.all([
    db.appointment.count({ where }),
    db.appointment.count({ where: { ...where, status: "completed" } }),
    db.appointment.count({ where: { ...where, status: "in_consultation" } }),
    db.appointment.count({
      where: { ...where, status: { in: ["requested", "confirmed", "payment_pending"] } },
    }),
    // Fee for appointments actually happening/having happened today — excludes
    // cancelled and merely-requested/payment-pending rows, which aren't real
    // revenue yet.
    db.appointment.aggregate({
      where: { ...where, status: { in: ["confirmed", "in_consultation", "completed"] } },
      _sum: { fee: true },
    }),
    db.doctor.findUnique({ where: { id: doctorId }, select: { rating: true, reviewCount: true, specialty: true, photoUrl: true } }),
  ]);

  return {
    total,
    completed,
    inConsultation,
    pending,
    revenueToday: revenue._sum.fee ?? 0,
    rating: doctor?.rating ?? null,
    reviewCount: doctor?.reviewCount ?? 0,
    specialty: doctor?.specialty ?? "",
    photoUrl: doctor?.photoUrl ?? null,
  };
}

export async function getUpcomingAppointments(doctorId: string, date: Date, limit = 5) {
  return db.appointment.findMany({
    where: {
      doctorId,
      scheduledFor: getDayRange(date),
      status: { in: ["confirmed", "requested"] },
    },
    orderBy: { scheduledFor: "asc" },
    take: limit,
  });
}
