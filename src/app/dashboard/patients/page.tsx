import type { Metadata } from "next";
import { CalendarDays, ClipboardList } from "lucide-react";
import { requireDoctor } from "@/lib/auth/guards";
import { getDoctorAppointments, APPOINTMENTS_PAGE_SIZE } from "@/lib/data/patients";
import { APPOINTMENT_RANGES, resolveAppointmentRange } from "@/lib/appointment-range";
import { PATIENT_STATUS_FILTERS } from "@/lib/constants/patients";
import { DOCTOR_RECORD_TYPES, resolveDoctorRecordType } from "@/lib/constants/dashboard";
import { hasDateRange } from "@/lib/date-range";
import { Card } from "@/components/ui/Card";
import { Pager } from "@/components/ui/Pager";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import { DebouncedSearchInput } from "@/components/ui/DebouncedSearchInput";
import { StatusFilterSelect } from "@/components/admin/StatusFilterSelect";
import { DateRangeFilter } from "@/components/admin/DateRangeFilter";
import { WalkInDialog } from "@/components/dashboard/WalkInDialog";
import { PatientsTable } from "./PatientsTable";
import { ConsultationsPanel, countCompletedConsultations } from "./ConsultationsPanel";

export const metadata: Metadata = { title: "Appointments — MrDocly" };
export const dynamic = "force-dynamic";

const TAB_ICONS = { appointments: CalendarDays, consultations: ClipboardList } as const;

export default async function PatientsPage({
  searchParams,
}: {
  searchParams: Promise<{
    type?: string;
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
    type: typeParam,
    status = "active",
    range: rangeParam,
    from,
    to,
    q = "",
    page: pageParam,
  } = await searchParams;

  const type = resolveDoctorRecordType(typeParam);
  const range = resolveAppointmentRange(rangeParam);
  const page = Math.max(1, Number(pageParam) || 1);
  const custom = hasDateRange(from, to);

  // Consultations are a straight list — no date range, status or search to
  // apply — so that branch skips the appointments query entirely rather than
  // running it for a table it won't render.
  const appointmentsView =
    type === "appointments"
      ? await getDoctorAppointments({ doctorId: user.doctorId, status, range, from, to, page, q })
      : null;
  const consultationCount = type === "consultations" ? await countCompletedConsultations(user.doctorId) : 0;

  const totalPages = Math.max(1, Math.ceil((appointmentsView?.total ?? 0) / APPOINTMENTS_PAGE_SIZE));

  // "Today" and "Tomorrow" are one calendar day, so the date would repeat on
  // every row for nothing. Every other view can span days.
  const showDate = custom || (range !== "today" && range !== "tomorrow");

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-semibold text-[1.375rem] text-ink">Appointments</h1>
          <p className="text-[13.5px] text-ink-muted">
            Everyone booked on WhatsApp plus anyone who walked in — today, upcoming, or past. Start a
            consultation, cancel, or open a patient&apos;s full history.
          </p>
        </div>
        <WalkInDialog />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border px-5 py-3.5 xl:flex-row xl:flex-wrap xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedTabs
              label="Record type"
              value={type}
              options={DOCTOR_RECORD_TYPES.map((option) => ({ ...option, icon: TAB_ICONS[option.value] }))}
              // Filters are dropped on the switch: none of them mean the same
              // thing against the consultations table, and carrying a status
              // like "payment_pending" across would silently empty it.
              hrefFor={(next) => `/dashboard/patients?type=${next}`}
            />
            <p className="text-[13.5px] text-ink-muted" aria-live="polite">
              {type === "consultations"
                ? `${consultationCount} consultation${consultationCount === 1 ? "" : "s"}`
                : `${appointmentsView?.total ?? 0} appointment${appointmentsView?.total === 1 ? "" : "s"}${custom ? " in the chosen dates" : ""}`}
            </p>
          </div>

          {type === "appointments" ? (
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
          ) : null}
        </div>

        {type === "consultations" ? (
          <ConsultationsPanel doctorId={user.doctorId} page={page} />
        ) : (
          <>
            <PatientsTable appointments={appointmentsView!.appointments} showDate={showDate} />
            <Pager
              page={page}
              totalPages={totalPages}
              basePath="/dashboard/patients"
              searchParams={{ status, range, from, to, q }}
            />
          </>
        )}
      </Card>
    </div>
  );
}
