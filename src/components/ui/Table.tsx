import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * One column of a `<Table>`. `render` gets the full row so cells can pull in
 * whatever fields they need (badges, links, action buttons) — this only
 * standardizes the shell (card, sticky header, empty state, responsive
 * hide-below), not what goes inside a cell.
 */
export type TableColumn<T> = {
  key: string;
  header: React.ReactNode;
  /** Hide this column below the given breakpoint, matching the existing `hidden ...:table-cell` pattern used across the app's tables. */
  hideBelow?: "sm" | "md" | "lg" | "xl";
  align?: "left" | "right";
  headerClassName?: string;
  cellClassName?: string;
  render: (row: T) => React.ReactNode;
};

/**
 * `xl` exists because of the sidebar. It appears at `lg` and takes 240px, so
 * a viewport of exactly 1024px leaves a table about 784px of room — a column
 * revealed at `lg` arrives precisely when the space to hold it disappears.
 * Wide columns should wait for `xl`.
 */
const HIDE_BELOW_CLASS: Record<NonNullable<TableColumn<unknown>["hideBelow"]>, string> = {
  sm: "hidden sm:table-cell",
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
  xl: "hidden xl:table-cell",
};

/**
 * Shared table shell — the `card` wrapper, sunken-header row, divider rows,
 * hover state, and empty-state message every list page in this app was
 * reimplementing by hand. Rows/cells stay fully custom via `render`.
 */
export function Table<T>({
  columns,
  rows,
  rowKey,
  emptyMessage,
  emptyIcon: EmptyIcon,
  className,
  bare = false,
}: {
  columns: TableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  emptyMessage: string;
  /** Icon shown above the empty-state message, matching the icon-plate empty pattern used elsewhere in the app. */
  emptyIcon?: LucideIcon;
  className?: string;
  /** Omit the outer `card` shell — use when nesting inside a page's own card/toolbar wrapper (the common case) to avoid a card-in-card border. */
  bare?: boolean;
}) {
  return (
    <div className={cn(!bare && "card overflow-hidden", className)}>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-surface-sunken/60 text-[11px] uppercase tracking-wide text-ink-muted">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    "px-3 py-2.5 font-semibold first:px-5 last:px-5",
                    col.align === "right" && "text-right",
                    col.hideBelow && HIDE_BELOW_CLASS[col.hideBelow],
                    col.headerClassName,
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-5 py-10 text-center">
                  <div className="flex flex-col items-center gap-2">
                    {EmptyIcon ? (
                      <span className="icon-plate icon-plate-brand size-11">
                        <EmptyIcon className="size-5" aria-hidden strokeWidth={2} />
                      </span>
                    ) : null}
                    <p className="text-[13.5px] text-ink-muted">{emptyMessage}</p>
                  </div>
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={rowKey(row)} className="border-t border-border text-[13.5px] hover:bg-surface-sunken/50">
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        "px-3 py-3 first:px-5 last:px-5",
                        col.align === "right" && "text-right",
                        col.hideBelow && HIDE_BELOW_CLASS[col.hideBelow],
                        col.cellClassName,
                      )}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
