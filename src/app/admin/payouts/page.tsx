import type { Metadata } from "next";
import Link from "next/link";
import { Wallet, HandCoins } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { getDoctorBalances, getPayouts, PAYOUTS_PAGE_SIZE } from "@/lib/data/payouts";
import { getPlatformSettings } from "@/lib/data/settings";
import { canCreatePayout, formatPaise } from "@/lib/payouts";
import { describePayoutAccount } from "@/lib/validation/payouts";
import { StatusBadge } from "@/components/ui/Badge";
import { Table, type TableColumn } from "@/components/ui/Table";
import { Pager } from "@/components/ui/Pager";
import { StatusFilterSelect } from "@/components/admin/StatusFilterSelect";
import { PayoutViewTabs, resolvePayoutView } from "@/components/admin/PayoutViewTabs";
import { CreatePayoutButton, SettlePayoutButtons } from "@/components/admin/PayoutActions";
import { ReviewPayoutAccountDialog } from "@/components/admin/ReviewPayoutAccountDialog";

export const metadata: Metadata = { title: "Payouts — MrDocly Admin" };
export const dynamic = "force-dynamic";

type Balance = Awaited<ReturnType<typeof getDoctorBalances>>[number];
type PayoutRow = Awaited<ReturnType<typeof getPayouts>>["payouts"][number];

const PAYOUT_STATUS_FILTERS = [
  { value: "all", label: "All statuses (default)" },
  { value: "draft", label: "Awaiting transfer" },
  { value: "paid", label: "Paid" },
  { value: "failed", label: "Failed" },
] as const;

/** Why the button is off, in the words the admin needs to fix it. Null means it's on. */
function blockedReason(balance: Balance, minPayoutPaise: number): string | null {
  if (!balance.account) return "No payout destination — the doctor hasn't chosen one yet";
  if (balance.account.status !== "verified") return "The chosen payout destination isn't verified yet";
  if (balance.payablePaise <= 0) {
    return balance.payablePaise === 0
      ? "Nothing payable right now"
      : "Balance is negative — a refund clawback nets off against the next earnings";
  }
  if (!canCreatePayout(balance.payablePaise, minPayoutPaise)) {
    return `Under the ${formatPaise(minPayoutPaise)} minimum — rolls into the next run`;
  }
  return null;
}

export default async function PayoutsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; status?: string; page?: string }>;
}) {
  await requireAdmin();
  const { view: viewParam, status = "all", page: pageParam } = await searchParams;
  const view = resolvePayoutView(viewParam);
  const page = Math.max(1, Number(pageParam) || 1);

  const settings = await getPlatformSettings();

  const balanceColumns: TableColumn<Balance>[] = [
    {
      key: "doctor",
      header: "Doctor",
      render: (balance) => (
        <>
          <Link href={`/admin/doctors/${balance.doctorId}`} className="font-medium text-ink hover:text-brand">
            {balance.name}
          </Link>
          {/* Dropped on phones: the name identifies the doctor and the
              payable figure is what this page is for — the email is the
              widest thing in the row and the least load-bearing. */}
          <p className="hidden text-[12px] text-ink-muted sm:block">{balance.email}</p>
        </>
      ),
    },
    {
      key: "account",
      header: "Payout account",
      hideBelow: "lg",
      // The primary destination leads, since that is where this doctor's
      // next transfer goes; a second saved account is named after it so an
      // admin can see there is one waiting to be verified.
      render: (balance) => (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[12.5px] text-ink-soft">{describePayoutAccount(balance.account)}</span>
            {balance.account ? <StatusBadge status={balance.account.status} /> : null}
          </div>
          {balance.accounts
            .filter((account) => !account.isPrimary)
            .map((account) => (
              <div key={account.id} className="flex items-center gap-2">
                <span className="text-[12px] text-ink-faint">
                  Also on file: {describePayoutAccount(account)}
                </span>
                <StatusBadge status={account.status} />
              </div>
            ))}
        </div>
      ),
    },
    {
      key: "onHold",
      header: "On hold",
      align: "right",
      hideBelow: "sm",
      cellClassName: "tabular-nums text-ink-soft",
      render: (balance) => formatPaise(balance.onHoldPaise),
    },
    {
      key: "payable",
      header: "Payable",
      align: "right",
      cellClassName: "tabular-nums font-semibold text-ink",
      render: (balance) => formatPaise(balance.payablePaise),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (balance) => (
        <div className="flex items-center justify-end gap-1.5">
          {balance.accounts
            .filter((account) => account.status === "unverified")
            .map((account) => (
              <ReviewPayoutAccountDialog
                key={account.id}
                accountId={account.id}
                doctorName={balance.name}
                method={account.method}
                accountHolderName={account.accountHolderName}
                accountNumber={account.accountNumber}
                ifsc={account.ifsc}
                upiVpa={account.upiVpa}
              />
            ))}
          <CreatePayoutButton
            doctorId={balance.doctorId}
            name={balance.name}
            payablePaise={balance.payablePaise}
            disabledReason={blockedReason(balance, settings.minPayoutPaise)}
          />
        </div>
      ),
    },
  ];

  const payoutColumns: TableColumn<PayoutRow>[] = [
    {
      key: "doctor",
      header: "Doctor",
      cellClassName: "font-medium text-ink",
      render: (payout) => payout.doctor.user.name,
    },
    {
      key: "period",
      header: "Covers",
      hideBelow: "md",
      cellClassName: "tabular-nums text-ink-soft",
      render: (payout) =>
        `${new Date(payout.periodStart).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} – ${new Date(
          payout.periodEnd,
        ).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · ${payout._count.entries} entries`,
    },
    {
      key: "reference",
      header: "Reference",
      hideBelow: "lg",
      cellClassName: "font-mono text-[12px] text-ink-soft",
      render: (payout) => payout.reference ?? payout.failureReason ?? "—",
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
      render: (payout) => <StatusBadge status={payout.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (payout) =>
        payout.status === "draft" || payout.status === "processing" ? (
          <SettlePayoutButtons payoutId={payout.id} name={payout.doctor.user.name} netPaise={payout.netPaise} />
        ) : (
          <span className="text-[12.5px] text-ink-faint">
            {payout.paidAt ? new Date(payout.paidAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"}
          </span>
        ),
    },
  ];

  const balances = view === "balances" ? await getDoctorBalances() : [];
  const { payouts, total } = view === "payouts" ? await getPayouts(status, page) : { payouts: [], total: 0 };
  const totalPages = Math.max(1, Math.ceil(total / PAYOUTS_PAGE_SIZE));
  const totalPayable = balances.reduce((sum, balance) => sum + Math.max(0, balance.payablePaise), 0);

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Payouts</h1>
        <p className="text-[13.5px] text-ink-muted">
          Patients pay the platform; this is where that money reaches the doctors. Creating a payout locks the
          amount — you transfer it from your own bank and record the reference here.
        </p>
      </div>

      <PayoutViewTabs view={view} />

      {view === "balances" ? (
        <div className="card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-border px-5 py-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <p className="text-[13.5px] text-ink-muted">{balances.length} doctor(s) with earnings</p>
            <p className="text-[13.5px] text-ink-soft">
              Owed right now: <span className="font-semibold tabular-nums text-ink">{formatPaise(totalPayable)}</span>
            </p>
          </div>
          <Table
            columns={balanceColumns}
            rows={balances}
            rowKey={(balance) => balance.doctorId}
            emptyMessage="No doctor has earned anything yet."
            emptyIcon={Wallet}
            bare
          />
        </div>
      ) : (
        <>
          <div className="card overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-border px-5 py-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <p className="text-[13.5px] text-ink-muted">{total} payout(s)</p>
              <StatusFilterSelect
                paramName="status"
                defaultValue="all"
                options={PAYOUT_STATUS_FILTERS}
                label="Filter payouts by status"
              />
            </div>
            <Table
              columns={payoutColumns}
              rows={payouts}
              rowKey={(payout) => payout.id}
              emptyMessage="No payouts yet. Create one from the Balances tab."
              emptyIcon={HandCoins}
              bare
            />
          </div>
          <Pager
            page={page}
            totalPages={totalPages}
            basePath="/admin/payouts"
            searchParams={{ view: "payouts", status }}
          />
        </>
      )}
    </div>
  );
}
