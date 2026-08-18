import type { Metadata } from "next";
import {
  Wallet,
  Clock,
  HandCoins,
  Percent,
  Receipt,
  CalendarDays,
  CalendarRange,
  Sun,
} from "lucide-react";
import { requireDoctorAccount } from "@/lib/auth/guards";
import { getDoctorEarnings } from "@/lib/data/payouts";
import { formatPaise } from "@/lib/payouts";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import { Table, type TableColumn } from "@/components/ui/Table";
import { PayoutAccountCard } from "./PayoutAccountCard";

export const metadata: Metadata = { title: "Earnings — MrDocly" };
export const dynamic = "force-dynamic";

type Entry = Awaited<ReturnType<typeof getDoctorEarnings>>["entries"][number];
type Payout = Awaited<ReturnType<typeof getDoctorEarnings>>["payouts"][number];

const DATE = { day: "numeric", month: "short", year: "numeric" } as const;

function Stat({
  icon: Icon,
  plate,
  label,
  value,
  hint,
}: {
  icon: typeof Wallet;
  plate: string;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="p-4">
      <span className={`icon-plate size-9 ${plate}`}>
        <Icon className="size-[18px]" aria-hidden strokeWidth={2} />
      </span>
      <p className="mt-3 text-[12.5px] font-semibold text-ink-soft">{label}</p>
      <p className="mt-0.5 text-[1.375rem] font-bold tabular-nums text-ink">{value}</p>
      <p className="mt-0.5 text-[12px] text-ink-muted">{hint}</p>
    </Card>
  );
}

const ENTRY_COLUMNS: TableColumn<Entry>[] = [
  {
    key: "date",
    header: "Date",
    cellClassName: "tabular-nums text-ink-soft",
    render: (entry) => new Date(entry.createdAt).toLocaleDateString("en-IN", DATE),
  },
  {
    key: "detail",
    header: "Detail",
    cellClassName: "text-ink",
    render: (entry) =>
      entry.type === "consultation"
        ? (entry.appointment?.patientName ?? "Consultation")
        : entry.type === "refund_reversal"
          ? (entry.note ?? "Refund adjustment")
          : (entry.note ?? "Adjustment"),
  },
  {
    key: "gross",
    header: "Fee",
    align: "right",
    hideBelow: "sm",
    cellClassName: "tabular-nums text-ink-soft",
    render: (entry) => formatPaise(entry.grossPaise),
  },
  {
    key: "commission",
    header: "Commission",
    align: "right",
    hideBelow: "md",
    cellClassName: "tabular-nums text-ink-soft",
    render: (entry) => formatPaise(-entry.commissionPaise),
  },
  {
    key: "net",
    header: "You earn",
    align: "right",
    cellClassName: "tabular-nums font-semibold text-ink",
    render: (entry) => formatPaise(entry.netPaise),
  },
  {
    key: "status",
    header: "Status",
    align: "right",
    render: (entry) => <StatusBadge status={entry.status} />,
  },
];

const PAYOUT_COLUMNS: TableColumn<Payout>[] = [
  {
    key: "date",
    header: "Date",
    cellClassName: "tabular-nums text-ink-soft",
    render: (payout) => new Date(payout.paidAt ?? payout.initiatedAt).toLocaleDateString("en-IN", DATE),
  },
  {
    key: "period",
    header: "Covers",
    hideBelow: "sm",
    cellClassName: "tabular-nums text-ink-soft",
    render: (payout) =>
      `${new Date(payout.periodStart).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} – ${new Date(
        payout.periodEnd,
      ).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`,
  },
  {
    key: "reference",
    header: "Reference",
    hideBelow: "md",
    cellClassName: "font-mono text-[12px] text-ink-soft",
    render: (payout) => payout.reference ?? "—",
  },
  {
    key: "amount",
    header: "Amount",
    align: "right",
    cellClassName: "tabular-nums font-semibold text-ink",
    render: (payout) => formatPaise(payout.netPaise),
  },
  {
    key: "status",
    header: "Status",
    align: "right",
    render: (payout) => <StatusBadge status={payout.status} />,
  },
];

export default async function EarningsPage() {
  // requireDoctorAccount, not requireDoctor: a doctor still awaiting
  // verification can have earnings from before, and can certainly set up where
  // to be paid.
  const user = await requireDoctorAccount();
  const earnings = await getDoctorEarnings(user.doctorId);

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Earnings</h1>
        <p className="text-[13.5px] text-ink-muted">
          What you&apos;ve earned, what&apos;s cleared for payout, and every transfer sent to you.
        </p>
      </div>

      {/* Earned, then held/paid. The three period figures answer "how am I
          doing", the four below answer "where is it" — different questions, so
          they don't share a row. */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          icon={Sun}
          plate="icon-plate-brand"
          label="Today"
          value={formatPaise(earnings.todayPaise)}
          hint="Credited since midnight"
        />
        <Stat
          icon={CalendarRange}
          plate="icon-plate-brand"
          label="This week"
          value={formatPaise(earnings.weekPaise)}
          hint="Monday to today"
        />
        <Stat
          icon={CalendarDays}
          plate="icon-plate-brand"
          label="This month"
          value={formatPaise(earnings.monthPaise)}
          hint={new Date().toLocaleString("en-IN", { month: "long" })}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          icon={Wallet}
          plate="icon-plate-brand"
          label="Available"
          value={formatPaise(earnings.payablePaise)}
          hint="Goes out in the next payout"
        />
        <Stat
          icon={Clock}
          plate="icon-plate-warning"
          label="On hold"
          value={formatPaise(earnings.onHoldPaise)}
          hint="Paid by patients, still clearing"
        />
        <Stat
          icon={HandCoins}
          plate="icon-plate-success"
          label="Lifetime paid"
          value={formatPaise(earnings.lifetimePaidPaise)}
          hint="Already transferred to you"
        />
        <Stat
          icon={Percent}
          plate="icon-plate-accent"
          label="Platform commission"
          value={formatPaise(earnings.commissionPaise)}
          hint="Deducted across all visits"
        />
      </div>

      <PayoutAccountCard accounts={earnings.accounts} />

      <Card className="overflow-hidden">
        <div className="flex items-center gap-3 border-b border-border px-5 py-4">
          <span className="icon-plate icon-plate-brand size-9 shrink-0">
            <Receipt className="size-[18px]" aria-hidden strokeWidth={2} />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold text-ink">Statement</h2>
            <p className="mt-0.5 text-[13px] text-ink-muted">
              Every visit you were paid for. A negative line is a refunded visit adjusted off a later payout.
            </p>
          </div>
        </div>
        <Table
          columns={ENTRY_COLUMNS}
          rows={earnings.entries}
          rowKey={(entry) => entry.id}
          emptyMessage="No earnings yet. Paid appointments show up here."
          emptyIcon={Receipt}
          bare
        />
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-[15px] font-semibold text-ink">Payout history</h2>
        </div>
        <Table
          columns={PAYOUT_COLUMNS}
          rows={earnings.payouts}
          rowKey={(payout) => payout.id}
          emptyMessage="No payouts sent yet."
          emptyIcon={HandCoins}
          bare
        />
      </Card>
    </div>
  );
}
