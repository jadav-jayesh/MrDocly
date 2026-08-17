import Link from "next/link";
import { CalendarDays, ClipboardList } from "lucide-react";
import { cn } from "@/lib/cn";
import { OVERSIGHT_TYPES, type OversightType } from "@/lib/constants/oversight";

const ICONS: Record<OversightType, typeof CalendarDays> = {
  appointments: CalendarDays,
  consultations: ClipboardList,
};

/**
 * Segmented switch between the two oversight record types.
 *
 * Plain links, not a client-side <Select>: this is the page's primary
 * dimension rather than a refinement of it, so it should read as two
 * destinations and stay usable (and crawlable, and middle-clickable) with no
 * JS. `q` rides along because a name someone typed is meaningful against
 * both tables; `status` and `page` are deliberately dropped, since neither
 * survives the switch in a way the reader would expect.
 */
export function RecordTypeTabs({ type, q }: { type: OversightType; q: string }) {
  return (
    <div
      className="inline-flex items-center gap-1 rounded-xl border border-border p-1"
      style={{ backgroundColor: "var(--surface-sunken)" }}
    >
      {OVERSIGHT_TYPES.map((option) => {
        const active = option.value === type;
        const Icon = ICONS[option.value];
        const params = new URLSearchParams({ type: option.value });
        if (q) params.set("q", q);

        return (
          <Link
            key={option.value}
            href={`/admin/oversight?${params.toString()}`}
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
