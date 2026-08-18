import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { dateRangeBounds, hasDateRange } from "@/lib/date-range";
import {
  appointmentRangeBounds,
  appointmentSortDirection,
  type AppointmentRange,
} from "@/lib/appointment-range";

const ACTIVE_STATUSES = ["requested", "confirmed", "in_consultation", "payment_pending"];

export const APPOINTMENTS_PAGE_SIZE = 20;

/**
 * One doctor's appointments over an arbitrary date range — the doctor-side
 * counterpart to the admin's cross-doctor `getAppointments`
 * (src/lib/data/oversight.ts), scoped by `doctorId` rather than searchable
 * across doctors.
 *
 * This used to be `getTodaysPatients`, hard-scoped to `getDayRange()`, which
 * meant a booking for tomorrow was on no screen in the product until the day
 * it happened. Range is now a parameter, and an explicit `from`/`to` pair
 * (the date inputs) wins over the `?range=` preset when present.
 */
export async function getDoctorAppointments({
  doctorId,
  status = "active",
  range,
  from,
  to,
  page = 1,
  q = "",
}: {
  doctorId: string;
  status?: string;
  range: AppointmentRange;
  from?: string;
  to?: string;
  page?: number;
  q?: string;
}) {
  const scheduledFor = hasDateRange(from, to)
    ? dateRangeBounds(from, to)
    : appointmentRangeBounds(range);

  const where: Prisma.AppointmentWhereInput = {
    doctorId,
    // An empty bounds object spreads to nothing, which is what "all dates" means.
    ...(Object.keys(scheduledFor).length > 0 ? { scheduledFor } : {}),
    ...(status === "active"
      ? { status: { in: ACTIVE_STATUSES } }
      : status === "all"
        ? {}
        : { status }),
    // Phone as well as name: a doctor looking someone up mid-call has the
    // number in front of them, not the spelling.
    ...(q ? { OR: [{ patientName: { contains: q } }, { patientPhone: { contains: q } }] } : {}),
  };

  const [appointments, total] = await Promise.all([
    db.appointment.findMany({
      where,
      orderBy: { scheduledFor: appointmentSortDirection(range) },
      skip: (page - 1) * APPOINTMENTS_PAGE_SIZE,
      take: APPOINTMENTS_PAGE_SIZE,
    }),
    db.appointment.count({ where }),
  ]);

  return { appointments, total };
}
