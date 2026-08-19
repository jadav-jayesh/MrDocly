import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ClipboardList } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { getAppointments, getConsultations, OVERSIGHT_PAGE_SIZE } from "@/lib/data/oversight";
import { getAuditLog, AUDIT_LOG_PAGE_SIZE } from "@/lib/data/audit-log";
import { AUDIT_ACTION_FILTERS } from "@/lib/constants/audit-log";
import { dateRangeBounds } from "@/lib/date-range";
import {
  resolveOversightStatus,
  resolveOversightType,
  statusFiltersFor,
  type OversightType,
} from "@/lib/constants/oversight";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import { StatusFilterSelect } from "@/components/admin/StatusFilterSelect";
import { RecordTypeTabs } from "@/components/admin/RecordTypeTabs";
import { Pager } from "@/components/ui/Pager";
import { DebouncedSearchInput } from "@/components/ui/DebouncedSearchInput";
import { DateRangeFilter } from "@/components/admin/DateRangeFilter";
import { Table, type TableColumn } from "@/components/ui/Table";
import { AuditPanel } from "./AuditPanel";

type AppointmentRow = Awaited<ReturnType<typeof getAppointments>>["appointments"][number];
type ConsultationRow = Awaited<ReturnType<typeof getConsultations>>["consultations"][number];

export const metadata: Metadata = { title: "Oversight — MrDocly Admin" };
export const dynamic = "force-dynamic";

const APPOINTMENT_COLUMNS: TableColumn<AppointmentRow>[] = [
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
    render: (appt) => (
      <Link href={`/admin/oversight/${appt.id}`} className="font-medium text-brand hover:underline">
        {appt.patientName}
      </Link>
    ),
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

const CONSULTATION_COLUMNS: TableColumn<ConsultationRow>[] = [
  {
    key: "doctor",
    header: "Doctor",
    cellClassName: "font-medium text-ink",
    render: (consultation) => consultation.doctor.user.name,
  },
  {
    key: "patient",
    header: "Patient",
    cellClassName: "text-ink-soft",
    render: (consultation) => consultation.appointment.patientName,
  },
  {
    key: "assessment",
    header: "Assessment",
    hideBelow: "md",
    cellClassName: "max-w-[280px] truncate text-ink-soft",
    render: (consultation) => consultation.assessment ?? "—",
  },
  {
    key: "status",
    header: "Status",
    render: (consultation) => <StatusBadge status={consultation.status} />,
  },
];

/**
 * The two record types have different row shapes, so each branch renders its
 * own `<Table>` and hands back only the count. That keeps one generic
 * `<Table<AppointmentRow | ConsultationRow>>` — and the per-cell narrowing it
 * would force into every `render` — out of this file.
 */
async function loadView(
  type: OversightType,
  status: string,
  page: number,
  q: string,
  action: string,
  from?: string,
  to?: string,
): Promise<{ total: number; table: React.ReactNode }> {
  if (type === "audit") {
    const { events, total } = await getAuditLog(action, page, dateRangeBounds(from, to));
    return {
      total,
      table: <AuditPanel events={events} total={total} action={action} page={page} from={from} to={to} />,
    };
  }

  if (type === "consultations") {
    const { consultations, total } = await getConsultations(status, page, q);
    return {
      total,
      table: (
        <Table
          columns={CONSULTATION_COLUMNS}
          rows={consultations}
          rowKey={(consultation) => consultation.id}
          emptyMessage="No consultations match this filter."
          emptyIcon={ClipboardList}
          bare
        />
      ),
    };
  }

  const { appointments, total } = await getAppointments(status, page, q);
  return {
    total,
    table: (
      <Table
        columns={APPOINTMENT_COLUMNS}
        rows={appointments}
        rowKey={(appt) => appt.id}
        emptyMessage="No appointments match this filter."
        emptyIcon={CalendarDays}
        bare
      />
    ),
  };
}

export default async function OversightPage({
  searchParams,
}: {
  searchParams: Promise<{
    type?: string;
    status?: string;
    q?: string;
    page?: string;
    action?: string;
    from?: string;
    to?: string;
  }>;
}) {
  await requireAdmin();
  const {
    type: typeParam,
    status: statusParam,
    q = "",
    page: pageParam,
    action = "all",
    from,
    to,
  } = await searchParams;

  const type = resolveOversightType(typeParam);
  const status = resolveOversightStatus(type, statusParam);
  const page = Math.max(1, Number(pageParam) || 1);

  const { total, table } = await loadView(type, status, page, q, action, from, to);
  const pageSize = type === "audit" ? AUDIT_LOG_PAGE_SIZE : OVERSIGHT_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const noun = type === "audit" ? "event" : type === "consultations" ? "consultation" : "appointment";

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Oversight</h1>
        <p className="text-[13.5px] text-ink-muted">
          {type === "audit"
            ? "Every state-changing action across the doctor panel and this console."
            : "Cross-doctor appointments and consultation records. Read-only — doctors manage their own queue, cancellations, and notes from the doctor panel."}
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border px-5 py-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            <RecordTypeTabs type={type} q={q} />
            {/* Live: with search-as-you-type the count changes while focus
                stays in the input, so it has to be announced rather than
                silently redrawn. */}
            <p className="text-[13.5px] text-ink-muted" aria-live="polite">
              {total} {noun}
              {total === 1 ? "" : "s"}
            </p>
          </div>
          {/* The audit log filters by action and date; the two record tables
              filter by status and search. Same row, different controls —
              showing all of them at once would offer filters that silently do
              nothing to the table underneath. */}
          {type === "audit" ? (
            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <DateRangeFilter label="Events" />
              <StatusFilterSelect
                paramName="action"
                defaultValue="all"
                options={AUDIT_ACTION_FILTERS}
                label="Filter by action"
              />
            </div>
          ) : (
            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              {/* No hidden type/status inputs any more — the debounced input
                  carries the whole existing query string through, so the record
                  type and status filter survive typing on their own. */}
              <DebouncedSearchInput
                value={q}
                placeholder="Search by patient or doctor…"
                label={`Search ${type}`}
              />
              {/* Remounted per type (`key`) so the <select> picks up the new
                  option list and the reset-to-"all" status, instead of showing
                  a stale value it no longer has an option for. */}
              <StatusFilterSelect
                key={type}
                paramName="status"
                defaultValue="all"
                options={statusFiltersFor(type)}
                label="Filter by status"
              />
            </div>
          )}
        </div>
        {table}
        {/* The audit panel brings its own pager (its query string is action +
            dates, not status + search), so this one is for the record tables. */}
        {type === "audit" ? null : (
          <Pager
            page={page}
            totalPages={totalPages}
            basePath="/admin/oversight"
            searchParams={{ type, status, q }}
          />
        )}
      </Card>
    </div>
  );
}
