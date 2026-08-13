import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { getAuditLog } from "@/lib/data/audit-log";
import { AUDIT_ACTION_FILTERS } from "@/lib/constants/audit-log";
import { describeAuditEvent } from "@/lib/audit-log-format";
import { Card } from "@/components/ui/Card";
import { StatusFilterSelect } from "@/components/admin/StatusFilterSelect";

export const metadata: Metadata = { title: "Audit Log — MrDocly Admin" };
export const dynamic = "force-dynamic";

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string }>;
}) {
  await requireAdmin();
  const { action = "all" } = await searchParams;
  const events = await getAuditLog(action, 150);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Audit log</h1>
        <p className="text-[13.5px] text-ink-muted">
          Every state-changing action across the doctor panel and this console, most recent 150.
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
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-surface-sunken/60 text-[11px] uppercase tracking-wide text-ink-muted">
                <th scope="col" className="px-5 py-2.5 font-semibold">When</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Actor</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Event</th>
                <th scope="col" className="hidden px-3 py-2.5 font-semibold sm:table-cell">IP</th>
              </tr>
            </thead>
            <tbody>
              {events.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-10 text-center text-[13.5px] text-ink-muted">
                    No events match this filter.
                  </td>
                </tr>
              ) : (
                events.map((event) => (
                  <tr key={event.id} className="border-t border-border text-[13.5px]">
                    <td className="px-5 py-3 tabular-nums text-ink-soft">
                      {new Date(event.createdAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "numeric",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </td>
                    <td className="px-3 py-3 text-ink-soft">{event.actor?.name ?? "System"}</td>
                    <td className="px-3 py-3 font-medium text-ink">{describeAuditEvent(event)}</td>
                    <td className="hidden px-3 py-3 tabular-nums text-ink-faint sm:table-cell">
                      {event.ipAddress ?? "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
