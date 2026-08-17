import Link from "next/link";
import { Wallet, HandCoins } from "lucide-react";
import { cn } from "@/lib/cn";

export const PAYOUT_VIEWS = [
  { value: "balances", label: "Balances" },
  { value: "payouts", label: "Payouts" },
] as const;

export type PayoutView = (typeof PAYOUT_VIEWS)[number]["value"];

export function resolvePayoutView(raw: string | undefined): PayoutView {
  return raw === "payouts" ? "payouts" : "balances";
}

const ICONS: Record<PayoutView, typeof Wallet> = {
  balances: Wallet,
  payouts: HandCoins,
};

/** Same segmented-link pattern as RecordTypeTabs and UserRoleTabs — who is owed, and what has been sent. */
export function PayoutViewTabs({ view }: { view: PayoutView }) {
  return (
    <div
      className="inline-flex items-center gap-1 rounded-xl border border-border p-1"
      style={{ backgroundColor: "var(--surface-sunken)" }}
    >
      {PAYOUT_VIEWS.map((option) => {
        const active = option.value === view;
        const Icon = ICONS[option.value];
        return (
          <Link
            key={option.value}
            href={`/admin/payouts?view=${option.value}`}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors",
              active ? "bg-surface text-ink" : "text-ink-muted hover:text-ink",
            )}
            style={active ? { boxShadow: "var(--edge-light), 0 1px 2px rgb(19 26 54 / 0.08)" } : undefined}
          >
            <Icon className="size-3.5" aria-hidden strokeWidth={2.2} />
            {option.label}
          </Link>
        );
      })}
    </div>
  );
}
