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

/**
 * The next few appointments from this moment on — deliberately NOT day-scoped.
 * It used to be `getDayRange(date)`, which meant tomorrow's bookings appeared
 * on no screen in the product until tomorrow; the doctor could not see their
 * own diary. `payment_pending` is included because a held slot is still time
 * the doctor has committed.
 */
export async function getUpcomingAppointments(doctorId: string, limit = 5) {
  return db.appointment.findMany({
    where: {
      doctorId,
      scheduledFor: { gte: new Date() },
      status: { in: ["confirmed", "requested", "payment_pending"] },
    },
    orderBy: { scheduledFor: "asc" },
    take: limit,
  });
}
