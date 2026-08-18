import Link from "next/link";
import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Which page numbers to render around the current page, MUI's
 * `<Pagination>` algorithm: always show first/last, a window around the
 * current page, and collapse the rest into an ellipsis.
 */
function pageWindow(page: number, totalPages: number, siblingCount = 1): (number | "ellipsis")[] {
  const totalNumbers = siblingCount * 2 + 5; // first, last, current, 2 ellipses
  if (totalPages <= totalNumbers) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const left = Math.max(page - siblingCount, 2);
  const right = Math.min(page + siblingCount, totalPages - 1);

  const items: (number | "ellipsis")[] = [1];
  if (left > 2) items.push("ellipsis");
  for (let p = left; p <= right; p++) items.push(p);
  if (right < totalPages - 1) items.push("ellipsis");
  items.push(totalPages);
  return items;
}

/**
 * Offset-pagination control for server-rendered, `?page=N`-driven lists.
 * `variant="numbered"` (default) is a MUI-`<Pagination>`-style row of page
 * buttons; `variant="simple"` is a plain Prev/Next pair for long/unknown
 * page counts where numbering doesn't add much.
 *
 * ponytail: no `variant="infinite"` here — infinite scroll needs client-side
 * fetching (IntersectionObserver + a JSON API route) instead of this
 * server-rendered `?page=N` link model. Add it as a separate client
 * component backed by an API route if a page actually needs it.
 */
export function Pager({
  page,
  totalPages,
  basePath,
  searchParams = {},
  variant = "numbered",
}: {
  page: number;
  totalPages: number;
  basePath: string;
  searchParams?: Record<string, string | undefined>;
  variant?: "numbered" | "simple";
}) {
  if (totalPages <= 1) return null;

  const hrefFor = (targetPage: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      if (value) params.set(key, value);
    }
    params.set("page", String(targetPage));
    return `${basePath}?${params.toString()}`;
  };

  const navButtonClass = (disabled: boolean) =>
    cn("btn btn-secondary h-9 px-4 text-[0.8125rem]", disabled && "pointer-events-none opacity-50");

  return (
    <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3.5 sm:px-5">
      {/* nowrap, or the numbered buttons squeeze this into "Page / 1 of / 16"
          stacked over three lines on a narrow screen. */}
      <p className="whitespace-nowrap text-[12.5px] text-ink-muted">
        Page {page} of {totalPages}
      </p>
      <div className="flex items-center gap-1.5">
        <Link href={hrefFor(page - 1)} aria-disabled={page <= 1} aria-label="Previous page" className={navButtonClass(page <= 1)}>
          <ChevronLeft className="size-3.5" aria-hidden />
          {variant === "simple" && "Prev"}
        </Link>

        {variant === "numbered" && (
          <span className="hidden items-center gap-1.5 sm:flex">
            {pageWindow(page, totalPages).map((item, i) =>
            item === "ellipsis" ? (
              <span key={`e${i}`} className="grid size-9 place-items-center text-ink-faint">
                <MoreHorizontal className="size-3.5" aria-hidden />
              </span>
            ) : (
              <Link
                key={item}
                href={hrefFor(item)}
                aria-current={item === page ? "page" : undefined}
                className={cn(
                  "grid size-9 place-items-center rounded-lg text-[0.8125rem] font-medium tabular-nums",
                  item === page ? "bg-brand text-white" : "text-ink-soft hover:bg-surface-sunken",
                )}
              >
                {item}
              </Link>
            ),
            )}
          </span>
        )}

        <Link
          href={hrefFor(page + 1)}
          aria-disabled={page >= totalPages}
          aria-label="Next page"
          className={navButtonClass(page >= totalPages)}
        >
          {variant === "simple" && "Next"}
          <ChevronRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
