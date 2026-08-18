import "server-only";
import { db } from "@/lib/db";

/**
 * Everything one patient has ever done, keyed on their phone number.
 *
 * The phone number IS the patient identity in this product — patients never
 * hold an account, they exist only as a number WhatsApp messages arrive
 * from (see the note on the Appointment model). So "this patient's history"
 * is unavoidably "every appointment sharing this patientPhone", and a
 * patient who books from a second number is, to this system, a second
 * patient. Worth knowing before trusting a visit count.
 *
 * `doctorId` scopes the result to one doctor's own appointments and MUST be
 * passed on any doctor-facing call — omitting it returns every doctor's
 * bookings for that number, which is only ever correct behind requireAdmin().
 */
export async function getPatientHistory({
  patientPhone,
  doctorId,
  take = 50,
}: {
  patientPhone: string;
  doctorId?: string;
  take?: number;
}) {
  return db.appointment.findMany({
    where: { patientPhone, ...(doctorId ? { doctorId } : {}) },
    orderBy: { scheduledFor: "desc" },
    take,
    include: {
      // Ordered oldest-first: a timeline reads downward in the order things
      // actually happened, unlike the appointment list above it.
      events: { orderBy: { createdAt: "asc" } },
      consultation: { select: { id: true, status: true } },
      doctor: { select: { user: { select: { name: true } } } },
    },
  });
}

export type PatientHistoryEntry = Awaited<ReturnType<typeof getPatientHistory>>[number];

/**
 * The headline counts above the timeline. Derived from the same rows the
 * page already fetched rather than re-queried — a second COUNT round-trip
 * for numbers this small is work for nothing.
 */
export function summarizeHistory(entries: PatientHistoryEntry[]) {
  return {
    total: entries.length,
    completed: entries.filter((entry) => entry.status === "completed").length,
    cancelled: entries.filter((entry) => entry.status === "cancelled").length,
    reschedules: entries.reduce(
      (sum, entry) => sum + entry.events.filter((event) => event.type === "rescheduled").length,
      0,
    ),
  };
}
