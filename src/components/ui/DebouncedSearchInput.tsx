"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, LoaderCircle } from "lucide-react";
import { nextSearchQuery } from "@/lib/search-params";
import { Input } from "@/components/ui/Field";
import { cn } from "@/lib/cn";

/**
 * Long enough that a normal typing rhythm produces one query rather than one
 * per keystroke, short enough that it still feels like live search.
 */
const DEFAULT_DELAY_MS = 300;

/**
 * Search box that writes into the URL as you type.
 *
 * Replaces a `<form method="get">` that only searched on Enter, and did a
 * full document navigation when it did.
 *
 * Three things worth knowing:
 *
 * - `router.replace`, not `push`. Every committed keystroke is a navigation,
 *   and with `push` a user who typed eight characters would need eight
 *   presses of Back to leave the page.
 * - `scroll: false`, or a long list jumps to the top mid-search.
 * - The whole existing query string is carried through, so the caller no
 *   longer needs hidden inputs to preserve its tab and filter params.
 */
export function DebouncedSearchInput({
  value,
  label,
  placeholder = "Search…",
  paramName = "q",
  delayMs = DEFAULT_DELAY_MS,
  className,
}: {
  /** The committed value, as read from the URL by the server component. */
  value: string;
  /** Accessible name — there's no visible label next to this control. */
  label: string;
  placeholder?: string;
  paramName?: string;
  delayMs?: number;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // A string, so the effect below doesn't re-run on every render just
  // because `useSearchParams()` handed back a new object identity.
  const queryString = searchParams.toString();

  const [draft, setDraft] = useState(value);
  const [isPending, startTransition] = useTransition();

  // The committed value changed somewhere other than this input — a tab
  // switch, the Back button, a filter that dropped `q`. Adopt it. When the
  // change came from our own commit below, `draft` already equals it and
  // this is a no-op.
  useEffect(() => setDraft(value), [value]);

  useEffect(() => {
    if (draft === value) return;
    const timer = setTimeout(() => {
      startTransition(() => {
        router.replace(`${pathname}?${nextSearchQuery(queryString, paramName, draft)}`, {
          scroll: false,
        });
      });
    }, delayMs);
    // Cleanup on every keystroke is the debounce: the pending commit for the
    // previous value is cancelled before a new one is scheduled.
    return () => clearTimeout(timer);
  }, [draft, value, queryString, pathname, paramName, delayMs, router]);

  return (
    <div className={cn("relative w-full sm:w-auto", className)}>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
        aria-hidden
      />
      <Input
        type="search"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="w-full pl-9 pr-9 sm:w-auto"
      />
      {isPending ? (
        <LoaderCircle
          className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-ink-faint"
          aria-hidden
        />
      ) : null}
    </div>
  );
}
