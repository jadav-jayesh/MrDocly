import type { Metadata } from "next";
import Link from "next/link";
import {
  IndianRupee,
  Percent,
  Wallet,
  CalendarCheck,
  ArrowRight,
  ScrollText,
  Stethoscope,
  Undo2,
  TimerOff,
  Landmark,
  CheckCircle2,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { getOverviewStats, getRecentAuditEvents } from "@/lib/data/admin-dashboard";
import { formatPaise } from "@/lib/payouts";
import { Card, CardContent } from "@/components/ui/Card";
import { describeAuditEvent } from "@/lib/audit-log-format";

export const metadata: Metadata = { title: "Dashboard — MrDocly Admin" };
export const dynamic = "force-dynamic";

const MONTH = new Date().toLocaleString("en-IN", { month: "long" });

export default async function AdminOverviewPage() {
  await requireAdmin();
  const [stats, recentEvents] = await Promise.all([getOverviewStats(), getRecentAuditEvents()]);

  /**
   * Only rows with something in them are rendered. A queue permanently showing
   * four zeroes teaches an admin to stop reading it, which is the opposite of
   * what a "needs attention" panel is for.
   */
  const attention = [
    {
      key: "pending",
      show: stats.pendingDoctors > 0,
      icon: Stethoscope,
      plate: "icon-plate-warning",
      label: `${stats.pendingDoctors} doctor${stats.pendingDoctors === 1 ? "" : "s"} awaiting verification`,
      hint: "They can't be booked until reviewed.",
      href: "/admin/users?filter=pending",
    },
    {
      key: "refunds",
      show: stats.refundsPending > 0,
      icon: Undo2,
      plate: "icon-plate-danger",
      label: `${stats.refundsPending} refund${stats.refundsPending === 1 ? "" : "s"} in flight`,
      hint: "Patient money on its way back.",
      href: "/admin/oversight",
    },
    {
      key: "stuck",
      show: stats.paymentsStuck > 0,
      icon: TimerOff,
      plate: "icon-plate-danger",
      label: `${stats.paymentsStuck} booking${stats.paymentsStuck === 1 ? "" : "s"} stuck on payment`,
      hint: "Hold lapsed — the slot is still blocked.",
      href: "/admin/oversight?status=payment_pending",
    },
    {
      key: "accounts",
      show: stats.payoutAccountsToReview > 0,
      icon: Landmark,
      plate: "icon-plate-brand",
      label: `${stats.payoutAccountsToReview} payout account${stats.payoutAccountsToReview === 1 ? "" : "s"} to verify`,
      hint: "No transfer can go out until you do.",
      href: "/admin/payouts",
    },
  ].filter((item) => item.show);

  const kpis = [
    {
      key: "revenue",
      icon: IndianRupee,
      plate: "icon-plate-brand",
      value: formatPaise(stats.revenuePaise),
      label: `Collected in ${MONTH}`,
      sub: `${stats.paidBookingsMonth} paid booking${stats.paidBookingsMonth === 1 ? "" : "s"}`,
    },
    {
      key: "commission",
      icon: Percent,
      plate: "icon-plate-success",
      value: formatPaise(stats.commissionPaise),
      label: "Platform commission",
      sub: `Your share of ${MONTH}`,
    },
    {
      key: "payable",
      icon: Wallet,
      plate: "icon-plate-warning",
      value: formatPaise(stats.payablePaise),
      label: "Ready to pay out",
      sub: `${formatPaise(stats.onHoldPaise)} still on hold`,
      href: "/admin/payouts",
    },
    {
      key: "appointments",
      icon: CalendarCheck,
      plate: "icon-plate-brand",
      value: String(stats.appointmentsToday),
      label: "Appointments today",
      sub: `${stats.consultationsToday} completed · ${stats.appointmentsMonth} this month`,
      href: "/admin/oversight",
    },
  ];

  return (
    <div className="mx-auto max-w-8xl space-y-6">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Overview</h1>
        <p className="text-[13.5px] text-ink-muted">
          Money collected, money owed, and anything waiting on you.
        </p>
      </div>

      {/* Money first. The old row counted doctors by verification state four
          different ways and said nothing about whether the platform was
          earning anything. */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const body = (
            <Card
              className={`h-full p-4 ${kpi.href ? "transition-colors hover:border-brand/40" : ""}`}
            >
              <span className={`icon-plate size-9 ${kpi.plate}`}>
                <kpi.icon className="size-[18px]" aria-hidden strokeWidth={2} />
              </span>
              <p className="mt-3 font-semibold text-[1.5rem] tabular-nums leading-tight text-ink">
                {kpi.value}
              </p>
              <p className="mt-0.5 text-[12.5px] font-medium text-ink-soft">{kpi.label}</p>
              <p className="mt-1 text-[12px] text-ink-muted">{kpi.sub}</p>
            </Card>
          );
          return kpi.href ? (
            <Link key={kpi.key} href={kpi.href} className="block">
              {body}
            </Link>
          ) : (
            <div key={kpi.key}>{body}</div>
          );
        })}
      </div>

      <div className="lg:grid lg:grid-cols-[1fr_22rem] lg:items-start lg:gap-6">
        <Card>
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-[15px] font-semibold text-ink">Recent activity</h2>
            <Link href="/admin/oversight?type=audit" className="text-[12.5px] font-semibold text-brand hover:underline">
              View all
            </Link>
          </div>
          <CardContent className="p-0">
            {recentEvents.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
                <span className="icon-plate icon-plate-brand size-11">
                  <ScrollText className="size-5" aria-hidden strokeWidth={2} />
                </span>
                <p className="text-[13.5px] text-ink-muted">No changes logged yet.</p>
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

        <Card className="mt-5 lg:mt-0">
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-[15px] font-semibold text-ink">Needs attention</h2>
          </div>
          <CardContent className="p-0">
            {attention.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
                <span className="icon-plate icon-plate-success size-11">
                  <CheckCircle2 className="size-5" aria-hidden strokeWidth={2} />
                </span>
                <p className="text-[13.5px] font-medium text-ink">All clear</p>
                <p className="text-[12.5px] text-ink-muted">
                  {stats.verifiedDoctors} verified doctor{stats.verifiedDoctors === 1 ? "" : "s"} live on the
                  platform.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {attention.map((item) => (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      className="flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-surface-sunken"
                    >
                      <span className={`icon-plate size-9 shrink-0 ${item.plate}`}>
                        <item.icon className="size-[18px]" aria-hidden strokeWidth={2} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] font-semibold text-ink">{item.label}</p>
                        <p className="mt-0.5 text-[12.5px] text-ink-muted">{item.hint}</p>
                      </div>
                      <ArrowRight className="mt-2 size-3.5 shrink-0 text-ink-faint" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
