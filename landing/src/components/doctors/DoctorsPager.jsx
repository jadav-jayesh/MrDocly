import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn.js";

/**
 * Which page numbers to draw: always the first and last, a window around the
 * current page, and an ellipsis for whatever that skips. The same shape the
 * product app's own Pager uses, so the two paginations behave alike.
 */
function pageWindow(page, totalPages, siblingCount = 1) {
  const slots = siblingCount * 2 + 5; // first, last, current, two ellipses
  if (totalPages <= slots) return Array.from({ length: totalPages }, (_, i) => i + 1);

  const left = Math.max(page - siblingCount, 2);
  const right = Math.min(page + siblingCount, totalPages - 1);

  const items = [1];
  if (left > 2) items.push("ellipsis-left");
  for (let p = left; p <= right; p++) items.push(p);
  if (right < totalPages - 1) items.push("ellipsis-right");
  items.push(totalPages);
  return items;
}

/**
 * Pagination for the doctor directory.
 *
 * Buttons rather than links: the page lives in the URL, but the list is
 * already in memory and paging it is a state change, not a navigation to
 * fetch. `onChange` writes the query string so Back still walks pages and a
 * filtered page-3 URL can be shared.
 *
 * Renders nothing at all for a single page — a pager under twelve doctors is
 * chrome describing the absence of a problem.
 */
export function DoctorsPager({ page, totalPages, onChange, className }) {
  if (totalPages <= 1) return null;

  const go = (next) => onChange(Math.min(Math.max(next, 1), totalPages));

  return (
    <nav aria-label="Doctor list pages" className={cn("flex items-center justify-center gap-1.5", className)}>
      <PagerButton onClick={() => go(page - 1)} disabled={page === 1} label="Previous page">
        <ChevronLeft aria-hidden className="size-4" />
      </PagerButton>

      {pageWindow(page, totalPages).map((item) =>
        typeof item === "number" ? (
          <PagerButton
            key={item}
            onClick={() => go(item)}
            active={item === page}
            label={`Page ${item}`}
            current={item === page}
          >
            {item}
          </PagerButton>
        ) : (
          <span key={item} aria-hidden className="px-1 text-[0.875rem] text-ink-faint">
            …
          </span>
        ),
      )}

      <PagerButton onClick={() => go(page + 1)} disabled={page === totalPages} label="Next page">
        <ChevronRight aria-hidden className="size-4" />
      </PagerButton>
    </nav>
  );
}

function PagerButton({ children, onClick, disabled, active, current, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-current={current ? "page" : undefined}
      className={cn(
        // 40px square: a pager is a row of small targets and the one place a
        // thumb misses most often.
        "grid size-10 cursor-pointer place-items-center rounded-full border text-[0.875rem] font-semibold transition-colors duration-200",
        active
          ? "border-brand bg-brand text-white"
          : "border-border bg-surface text-ink-soft hover:border-brand/40 hover:text-brand",
        disabled && "cursor-not-allowed opacity-40 hover:border-border hover:text-ink-soft",
      )}
    >
      {children}
    </button>
  );
}
