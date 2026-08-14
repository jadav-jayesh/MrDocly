import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { getAuditLog, AUDIT_LOG_PAGE_SIZE } from "@/lib/data/audit-log";
import { AUDIT_ACTION_FILTERS } from "@/lib/constants/audit-log";
import { describeAuditEvent } from "@/lib/audit-log-format";
import { Card } from "@/components/ui/Card";
import { StatusFilterSelect } from "@/components/admin/StatusFilterSelect";
import { Pager } from "@/components/ui/Pager";
import { Table, type TableColumn } from "@/components/ui/Table";
import { ScrollText } from "lucide-react";

type AuditEventRow = Awaited<ReturnType<typeof getAuditLog>>["events"][number];

export const metadata: Metadata = { title: "Audit Log — MrDocly Admin" };
export const dynamic = "force-dynamic";

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; page?: string }>;
}) {
  await requireAdmin();
  const { action = "all", page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const { events, total } = await getAuditLog(action, page);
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
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <p className="text-[13.5px] text-ink-muted">{events.length} event(s)</p>
          <StatusFilterSelect
            paramName="action"
            defaultValue="all"
            options={AUDIT_ACTION_FILTERS}
            label="Filter by action"
          />
        </div>
        <Table
          columns={columns}
          rows={events}
          rowKey={(event) => event.id}
          emptyMessage="No events match this filter."
          emptyIcon={ScrollText}
          bare
        />
        <Pager page={page} totalPages={totalPages} basePath="/admin/audit-log" searchParams={{ action }} />
      </Card>
    </div>
  );
}
