import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { getAppointments, OVERSIGHT_PAGE_SIZE } from "@/lib/data/oversight";
import { APPOINTMENT_STATUS_FILTERS } from "@/lib/constants/oversight";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import { StatusFilterSelect } from "@/components/admin/StatusFilterSelect";
import { Pager } from "@/components/ui/Pager";
import { Input } from "@/components/ui/Field";
import { Table, type TableColumn } from "@/components/ui/Table";
import { CalendarDays } from "lucide-react";

type AppointmentRow = Awaited<ReturnType<typeof getAppointments>>["appointments"][number];

export const metadata: Metadata = { title: "Appointments — MrDocly Admin" };
export const dynamic = "force-dynamic";

export default async function AppointmentsOversightPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>;
}) {
  await requireAdmin();
  const { status = "all", q = "", page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const { appointments, total } = await getAppointments(status, page, q);
  const totalPages = Math.max(1, Math.ceil(total / OVERSIGHT_PAGE_SIZE));

  const columns: TableColumn<AppointmentRow>[] = [
    {
      key: "doctor",
      header: "Doctor",
      cellClassName: "font-medium text-ink",
      render: (appt) => appt.doctor.user.name,
    },
    {
      key: "patient",
      header: "Patient",
      cellClassName: "text-ink-soft",
      render: (appt) => appt.patientName,
    },
    {
      key: "scheduled",
      header: "Scheduled",
      hideBelow: "sm",
      cellClassName: "tabular-nums text-ink-soft",
      render: (appt) =>
        new Date(appt.scheduledFor).toLocaleString("en-IN", {
          day: "numeric",
          month: "short",
          hour: "numeric",
          minute: "2-digit",
        }),
    },
    {
      key: "status",
      header: "Status",
      render: (appt) => <StatusBadge status={appt.status} />,
    },
  ];

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Appointments</h1>
        <p className="text-[13.5px] text-ink-muted">
          Cross-doctor view. Read-only — doctors manage their own queue and cancellations from the
          doctor panel.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <p className="text-[13.5px] text-ink-muted">{appointments.length} appointment(s)</p>
          <div className="flex flex-wrap items-center gap-2.5">
            <form method="get" action="/admin/appointments">
              <input type="hidden" name="status" value={status} />
              <Input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Search by patient or doctor…"
                aria-label="Search appointments"
                className="w-auto"
              />
            </form>
            <StatusFilterSelect
              paramName="status"
              defaultValue="all"
              options={APPOINTMENT_STATUS_FILTERS}
              label="Filter by status"
            />
          </div>
        </div>
        <Table
          columns={columns}
          rows={appointments}
          rowKey={(appt) => appt.id}
          emptyMessage="No appointments match this filter."
          emptyIcon={CalendarDays}
          bare
        />
        <Pager page={page} totalPages={totalPages} basePath="/admin/appointments" searchParams={{ status, q }} />
      </Card>
    </div>
  );
}
