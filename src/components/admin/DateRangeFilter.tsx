"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { Input } from "@/components/ui/Field";
import { hasDateRange } from "@/lib/date-range";

/**
 * From/to date filter, written straight into the URL like every other filter
 * on these pages, so a filtered view stays linkable and survives a reload.
 *
 * Native `<input type="date">` rather than a custom picker: it's keyboard
 * accessible, localised by the browser, and gives mobile users the OS date
 * wheel for free.
 */
export function DateRangeFilter({
  fromParam = "from",
  toParam = "to",
  label = "date",
}: {
  fromParam?: string;
  toParam?: string;
  /** Used in the accessible names, e.g. "Events from". */
  label?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const from = searchParams.get(fromParam) ?? "";
  const to = searchParams.get(toParam) ?? "";

  const apply = (next: Partial<{ from: string; to: string }>) => {
    const params = new URLSearchParams(searchParams);
    for (const [param, value] of [
      [fromParam, next.from ?? from],
      [toParam, next.to ?? to],
    ] as const) {
      if (value) params.set(param, value);
      else params.delete(param);
    }
    // Same reason as StatusFilterSelect: a narrowed result set makes the
    // page number you were on meaningless.
    params.delete("page");
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        type="date"
        value={from}
        max={to || undefined}
        onChange={(event) => apply({ from: event.target.value })}
        aria-label={`${label} from`}
        className="w-auto"
      />
      <span className="text-[12.5px] text-ink-muted">to</span>
      <Input
        type="date"
        value={to}
        min={from || undefined}
        onChange={(event) => apply({ to: event.target.value })}
        aria-label={`${label} to`}
        className="w-auto"
      />
      {hasDateRange(from, to) ? (
        <button
          type="button"
          onClick={() => apply({ from: "", to: "" })}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] font-medium text-ink-muted hover:bg-surface-sunken hover:text-ink"
        >
          <X className="size-3.5" aria-hidden />
          Clear
        </button>
      ) : null}
    </div>
  );
}
