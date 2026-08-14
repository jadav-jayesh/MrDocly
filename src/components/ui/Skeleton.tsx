import { cn } from "@/lib/cn";

/** A shimmering placeholder block — building block for page-specific loading.tsx skeletons. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-surface-sunken", className)} aria-hidden />;
}

/**
 * Generic skeleton for a `Table`-shaped list page: header bar + N shimmering
 * rows, same `card overflow-hidden` shell as the real table so layout
 * doesn't jump when data arrives. Drop straight into a route's `loading.tsx`.
 */
export function TableSkeleton({
  rows = 6,
  cols = 5,
  toolbarFields = 1,
}: {
  rows?: number;
  cols?: number;
  /** Number of `h-9 w-40` control placeholders in the toolbar (search box, filter select, ...) — match the real page's toolbar to avoid layout shift when data loads. */
  toolbarFields?: number;
}) {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <Skeleton className="h-4 w-32" />
        <div className="flex items-center gap-2.5">
          {Array.from({ length: toolbarFields }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-40" />
          ))}
        </div>
      </div>
      <div>
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-border px-5 py-3.5">
            {Array.from({ length: cols }).map((_, j) => (
              <Skeleton key={j} className="h-4 flex-1" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
