import { getAuditLog, AUDIT_LOG_PAGE_SIZE } from "@/lib/data/audit-log";
import { describeAuditEvent } from "@/lib/audit-log-format";
import { Pager } from "@/components/ui/Pager";
import { Table, type TableColumn } from "@/components/ui/Table";
import { ScrollText } from "lucide-react";

type AuditEventRow = Awaited<ReturnType<typeof getAuditLog>>["events"][number];

/**
 * Every state-changing action across the doctor panel and this console.
 *
 * Was its own page and its own nav entry (/admin/audit-log, which now
 * redirects here). It reads as a third record type rather than a separate
 * destination: "what happened to this booking" and "who did that" are the
 * same investigation, and an admin was previously expected to know which of
 * two pages held which half of it.
 */
export function AuditPanel({
  events,
  total,
  action,
  page,
  from,
  to,
}: {
  events: AuditEventRow[];
  total: number;
  action: string;
  page: number;
  from?: string;
  to?: string;
}) {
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
    <>
      <Table
        columns={columns}
        rows={events}
        rowKey={(event) => event.id}
        emptyMessage="No events match these filters."
        emptyIcon={ScrollText}
        bare
      />
      <Pager
        page={page}
        totalPages={totalPages}
        basePath="/admin/oversight"
        searchParams={{ type: "audit", action, from, to }}
      />
    </>
  );
}
