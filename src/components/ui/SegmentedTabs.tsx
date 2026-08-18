import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * A segmented switch between views of one page, rendered as plain links.
 *
 * Not a client component and not a <Select>: these are destinations rather
 * than a refinement of what's on screen, so they should stay middle-clickable,
 * crawlable, and usable with no JS. Extracted from the admin oversight page's
 * own tabs when the doctor panel needed the same control for
 * appointments/consultations and profile/reviews.
 */
export function SegmentedTabs({
  options,
  value,
  hrefFor,
  label,
}: {
  options: ReadonlyArray<{ value: string; label: string; icon?: LucideIcon }>;
  value: string;
  hrefFor: (value: string) => string;
  /** Names the group for screen readers, e.g. "Record type". */
  label: string;
}) {
  return (
    <nav
      aria-label={label}
      className="inline-flex items-center gap-1 rounded-xl border border-border p-1"
      style={{ backgroundColor: "var(--surface-sunken)" }}
    >
      {options.map((option) => {
        const active = option.value === value;
        const Icon = option.icon;
        return (
          <Link
            key={option.value}
            href={hrefFor(option.value)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors",
              active ? "bg-surface text-ink" : "text-ink-muted hover:text-ink",
            )}
            style={active ? { boxShadow: "var(--edge-light), 0 1px 2px rgb(19 26 54 / 0.08)" } : undefined}
          >
            {Icon ? <Icon className="size-3.5" aria-hidden strokeWidth={2.2} /> : null}
            {option.label}
          </Link>
        );
      })}
    </nav>
  );
}
