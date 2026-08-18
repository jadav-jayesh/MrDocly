import type { Metadata } from "next";
import { requireDoctor } from "@/lib/auth/guards";
import { getDoctorAppointments, APPOINTMENTS_PAGE_SIZE } from "@/lib/data/patients";
import { APPOINTMENT_RANGES, resolveAppointmentRange } from "@/lib/appointment-range";
import { PATIENT_STATUS_FILTERS } from "@/lib/constants/patients";
import { hasDateRange } from "@/lib/date-range";
import { Card } from "@/components/ui/Card";
import { Pager } from "@/components/ui/Pager";
import { DebouncedSearchInput } from "@/components/ui/DebouncedSearchInput";
import { StatusFilterSelect } from "@/components/admin/StatusFilterSelect";
import { DateRangeFilter } from "@/components/admin/DateRangeFilter";
import { WalkInDialog } from "@/components/dashboard/WalkInDialog";
import { PatientsTable } from "./PatientsTable";

export const metadata: Metadata = { title: "Appointments — MrDocly" };
export const dynamic = "force-dynamic";

export default async function PatientsPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    range?: string;
    from?: string;
    to?: string;
    q?: string;
    page?: string;
  }>;
}) {
  const user = await requireDoctor();
  const {
    status = "active",
    range: rangeParam,
    from,
    to,
    q = "",
    page: pageParam,
  } = await searchParams;

  const range = resolveAppointmentRange(rangeParam);
  const page = Math.max(1, Number(pageParam) || 1);
  const custom = hasDateRange(from, to);

  const { appointments, total } = await getDoctorAppointments({
    doctorId: user.doctorId,
    status,
    range,
    from,
    to,
    page,
    q,
  });
  const totalPages = Math.max(1, Math.ceil(total / APPOINTMENTS_PAGE_SIZE));

  // "Today" and "Tomorrow" are one calendar day, so the date would repeat on
  // every row for nothing. Every other view can span days.
  const showDate = custom || (range !== "today" && range !== "tomorrow");

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-semibold text-[1.375rem] text-ink">Appointments</h1>
          <p className="text-[13.5px] text-ink-muted">
            Everyone booked on WhatsApp plus anyone who walked in — today, upcoming, or past. Start
            a consultation, cancel, or open a patient&apos;s full history.
          </p>
        </div>
        <WalkInDialog />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border px-5 py-3.5 xl:flex-row xl:flex-wrap xl:items-center xl:justify-between">
          <p className="text-[13.5px] text-ink-muted" aria-live="polite">
            {total} appointment{total === 1 ? "" : "s"}
            {custom ? " in the chosen dates" : ""}
          </p>
          <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center xl:w-auto">
            <DebouncedSearchInput
              value={q}
              placeholder="Search name or phone…"
              label="Search appointments"
            />
            {/* The preset and the explicit dates are the same filter in two
                shapes: picking dates wins, and the preset select stays visible
                so clearing them is one click back to a normal view. */}
            <StatusFilterSelect
              paramName="range"
              defaultValue="today"
              options={APPOINTMENT_RANGES}
              label="Filter by date"
            />
            <DateRangeFilter label="Appointments" />
            <StatusFilterSelect
              paramName="status"
              defaultValue="active"
              options={PATIENT_STATUS_FILTERS}
              label="Filter by status"
            />
          </div>
        </div>

        <PatientsTable appointments={appointments} showDate={showDate} />

        <Pager
          page={page}
          totalPages={totalPages}
          basePath="/dashboard/patients"
          searchParams={{ status, range, from, to, q }}
        />
      </Card>
    </div>
  );
}
