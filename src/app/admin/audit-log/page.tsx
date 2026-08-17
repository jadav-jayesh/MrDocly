import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { getAuditLog, AUDIT_LOG_PAGE_SIZE } from "@/lib/data/audit-log";
import { AUDIT_ACTION_FILTERS } from "@/lib/constants/audit-log";
import { describeAuditEvent } from "@/lib/audit-log-format";
import { Card } from "@/components/ui/Card";
import { StatusFilterSelect } from "@/components/admin/StatusFilterSelect";
import { DateRangeFilter } from "@/components/admin/DateRangeFilter";
import { dateRangeBounds } from "@/lib/date-range";
import { Pager } from "@/components/ui/Pager";
import { Table, type TableColumn } from "@/components/ui/Table";
import { ScrollText } from "lucide-react";

type AuditEventRow = Awaited<ReturnType<typeof getAuditLog>>["events"][number];

export const metadata: Metadata = { title: "Audit Log — MrDocly Admin" };
export const dynamic = "force-dynamic";

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; page?: string; from?: string; to?: string }>;
}) {
  await requireAdmin();
  const { action = "all", page: pageParam, from, to } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const { events, total } = await getAuditLog(action, page, dateRangeBounds(from, to));
  const totalPages = Math.max(1, Math.ceil(total / AUDIT_LOG_PAGE_SIZE));

  const columns: TableColumn<AuditEventRow>[] = [
    {
      key: "when",
      header: "When",
      cellClassName: "tabular-nums text-ink-soft",
      render: (event) =>
        new Date(event.createdAt).toLocaleString("en-IN", {
          day: "numeric",
          month: "short",
          hour: "numeric",
          minute: "2-digit",
          second: "2-digit",
        }),
    },
    {
      key: "actor",
      header: "Actor",
      cellClassName: "text-ink-soft",
      render: (event) => event.actor?.name ?? "System",
    },
    {
      key: "event",
      header: "Event",
      cellClassName: "font-medium text-ink",
      render: (event) => describeAuditEvent(event),
    },
    {
      key: "ip",
      header: "IP",
      hideBelow: "sm",
      cellClassName: "tabular-nums text-ink-faint",
      render: (event) => event.ipAddress ?? "—",
    },
  ];

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Audit log</h1>
        <p className="text-[13.5px] text-ink-muted">
          Every state-changing action across the doctor panel and this console.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border px-5 py-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          {/* `total`, not `events.length` — the latter counts the current
              page and reads as "20 events" on a 400-event log. */}
          <p className="text-[13.5px] text-ink-muted">
            {total} event{total === 1 ? "" : "s"}
          </p>
          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            <DateRangeFilter label="Events" />
            <StatusFilterSelect
              paramName="action"
              defaultValue="all"
              options={AUDIT_ACTION_FILTERS}
              label="Filter by action"
            />
          </div>
        </div>
        <Table
          columns={columns}
          rows={events}
          rowKey={(event) => event.id}
          emptyMessage="No events match these filters."
          emptyIcon={ScrollText}
          bare
        />
        <Pager page={page} totalPages={totalPages} basePath="/admin/audit-log" searchParams={{ action, from, to }} />
      </Card>
    </div>
  );
}
