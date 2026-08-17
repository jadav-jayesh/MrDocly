import Link from "next/link";
import { Stethoscope, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/cn";
import { USER_TABS, type UserTab } from "@/lib/constants/users";

const ICONS: Record<UserTab, typeof Stethoscope> = {
  doctor: Stethoscope,
  admin: ShieldCheck,
};

/**
 * Segmented switch between the two user populations, mirroring
 * RecordTypeTabs on the oversight page.
 *
 * Plain links, not a client-side <Select>: this is the page's primary
 * dimension rather than a refinement of it, so it should read as two
 * destinations and stay usable (and middle-clickable) with no JS.
 *
 * Every refinement is dropped on the way across — search, verification
 * filter, page. Each tab is its own view of its own population, and arriving
 * at one already narrowed by a search typed against the other is a filtered
 * result nobody asked for. The counts below are therefore unfiltered too:
 * they say how big each population is, not how much of it some stale query
 * happens to match.
 */
export function UserRoleTabs({ tab, counts }: { tab: UserTab; counts: Record<UserTab, number> }) {
  return (
    <div
      className="inline-flex items-center gap-1 rounded-xl border border-border p-1"
      style={{ backgroundColor: "var(--surface-sunken)" }}
    >
      {USER_TABS.map((option) => {
        const active = option.value === tab;
        const Icon = ICONS[option.value];
        return (
          <Link
            key={option.value}
            href={`/admin/users?role=${option.value}`}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors",
              active ? "bg-surface text-ink" : "text-ink-muted hover:text-ink",
            )}
            style={active ? { boxShadow: "var(--edge-light), 0 1px 2px rgb(19 26 54 / 0.08)" } : undefined}
          >
            <Icon className="size-3.5" aria-hidden strokeWidth={2.2} />
            {option.label}
            <span className={cn("tabular-nums", active ? "text-ink-muted" : "text-ink-faint")}>
              {counts[option.value]}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
