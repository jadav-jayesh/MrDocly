import type { Metadata } from "next";
import Link from "next/link";
import { Stethoscope, CheckCircle2, XCircle, Users, ArrowRight, ScrollText } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { getOverviewStats, getRecentAuditEvents } from "@/lib/data/admin-dashboard";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { describeAuditEvent } from "@/lib/audit-log-format";

export const metadata: Metadata = { title: "Dashboard — MrDocly Admin" };
export const dynamic = "force-dynamic";

const STAT_CARDS = [
  { key: "pending", label: "Pending Verification", icon: Stethoscope, plate: "icon-plate-warning" },
  { key: "verified", label: "Verified Doctors", icon: CheckCircle2, plate: "icon-plate-success" },
  { key: "rejected", label: "Rejected", icon: XCircle, plate: "icon-plate-danger" },
  { key: "totalUsers", label: "Total Users", icon: Users, plate: "icon-plate-brand" },
] as const;

export default async function AdminOverviewPage() {
  await requireAdmin();
  const [stats, recentEvents] = await Promise.all([getOverviewStats(), getRecentAuditEvents()]);

  return (
    <div className="mx-auto max-w-8xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-semibold text-[1.375rem] text-ink">Overview</h1>
          <p className="text-[13.5px] text-ink-muted">Platform health at a glance.</p>
        </div>
        {stats.pending > 0 ? (
          <Link href="/admin/users?filter=pending">
            <Button size="sm">
              Review {stats.pending} pending
              <ArrowRight className="size-3.5" aria-hidden />
            </Button>
          </Link>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STAT_CARDS.map((stat) => (
          <Card key={stat.key} className="p-4">
            <span className={`icon-plate size-9 ${stat.plate}`}>
              <stat.icon className="size-[18px]" aria-hidden strokeWidth={2} />
            </span>
            <p className="mt-3 font-semibold text-[1.5rem] tabular-nums text-ink">{stats[stat.key]}</p>
            <p className="text-[12.5px] text-ink-muted">{stat.label}</p>
          </Card>
        ))}
      </div>

      <Card>
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-[15px] font-semibold text-ink">Recent activity</h2>
          <Link href="/admin/audit-log" className="text-[12.5px] font-semibold text-brand hover:underline">
            View all
          </Link>
        </div>
        <CardContent className="p-0">
          {recentEvents.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
              <span className="icon-plate icon-plate-brand size-11">
                <ScrollText className="size-5" aria-hidden strokeWidth={2} />
              </span>
              <p className="text-[13.5px] text-ink-muted">Nothing logged yet.</p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {recentEvents.map((event) => (
                <li key={event.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-medium text-ink">{describeAuditEvent(event)}</p>
                    <p className="text-[12px] text-ink-muted">{event.actor?.name ?? "System"}</p>
                  </div>
                  <p className="shrink-0 text-[12.5px] tabular-nums text-ink-soft">
                    {new Date(event.createdAt).toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
