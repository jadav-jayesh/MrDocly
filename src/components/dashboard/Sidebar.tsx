"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  ListOrdered,
  UserRound,
  Wallet,
  CalendarDays,
  Settings,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { Role } from "@/lib/auth/roles";

// Five entries, ordered by time of day rather than by category: the queue is
// what a doctor opens during clinic hours, so it sits above the list of
// everything booked.
//
// Two pairs used to be separate entries and are now views of one destination,
// because each pair answered the same question twice — see the `?type=` switch
// on the appointments page (appointments/consultations) and the `?tab=` switch
// on profile (details/reviews). Both old routes still exist as redirects.
//
// The profile entry is plain "Profile" rather than "Practice Profile": the
// header's account block leads to the same page, and one destination under
// two different names reads as two places.
const DOCTOR_NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/queue", label: "Current Queue", icon: ListOrdered },
  { href: "/dashboard/patients", label: "Appointments", icon: Users, matchAlso: "/dashboard/consultations" },
  { href: "/dashboard/earnings", label: "Earnings", icon: Wallet },
  { href: "/dashboard/profile", label: "Profile", icon: UserRound, matchAlso: "/dashboard/reviews" },
];

// Five entries. Verification lives inside the doctors list (an account and
// its verification decision are the same row, not two workflows), and three
// former entries are now `?type=`/`?tab=` views: appointments and
// consultations under Oversight, the audit log under Oversight too — "what
// happened to this booking" and "who did that" are one investigation — and
// the admin's own account under Settings, which is also where the header's
// account block points. Every old route still resolves via a redirect.
const ADMIN_NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/users", label: "Doctors", icon: Users, matchAlso: "/admin/doctors" },
  { href: "/admin/oversight", label: "Oversight", icon: CalendarDays, matchAlso: "/admin/audit-log" },
  { href: "/admin/payouts", label: "Payouts", icon: Wallet },
  { href: "/admin/settings", label: "Settings", icon: Settings, matchAlso: "/admin/profile" },
];

const NAV_BY_ROLE: Record<
  Role,
  { home: string; sectionLabel: string; ariaLabel: string; items: typeof DOCTOR_NAV_ITEMS }
> = {
  doctor: {
    home: "/dashboard",
    sectionLabel: "Doctor Portal",
    ariaLabel: "Dashboard",
    items: DOCTOR_NAV_ITEMS,
  },
  admin: {
    home: "/admin",
    sectionLabel: "Admin Console",
    ariaLabel: "Admin",
    items: ADMIN_NAV_ITEMS,
  },
};

const COLLAPSE_STORAGE_KEY = "mrdocly-sidebar-collapsed";

/**
 * The count beside a nav entry. Collapsed, it degrades to a dot: a two-digit
 * pill does not fit a 68px rail, and "there is something here" is the part
 * that matters at that width — the number is one hover away.
 */
function NavBadge({
  count,
  active,
  narrow,
  label,
}: {
  count: number;
  active: boolean;
  narrow: boolean;
  label: string;
}) {
  if (count <= 0) return null;
  const text = count > 99 ? "99+" : String(count);

  if (narrow) {
    return (
      <>
        <span aria-hidden className="absolute right-2 top-2 size-2 rounded-full bg-warning" />
        {/* Collapsed, the label is a `title` rather than text, so the count has
            to be announced here or it is invisible to a screen reader. */}
        <span className="sr-only">
          {label}: {text} waiting
        </span>
      </>
    );
  }

  return (
    <span
      className={cn(
        "ml-auto min-w-5 rounded-full px-1.5 py-0.5 text-center text-[11px] font-bold tabular-nums",
        active ? "bg-white/25 text-on-brand" : "bg-warning-soft text-warning",
      )}
    >
      {text}
      <span className="sr-only"> waiting</span>
    </span>
  );
}

export function Sidebar({
  role,
  badges = {},
}: {
  role: Role;
  /**
   * Counts to show against a nav entry, keyed by href. The admin console's
   * work — verify this doctor, look at this stuck payment, approve this payout
   * account — used to be invisible until you opened Overview; this makes the
   * nav itself say whether there is anything waiting.
   */
  badges?: Record<string, number>;
}) {
  const pathname = usePathname();
  const { home, sectionLabel, ariaLabel, items } = NAV_BY_ROLE[role];

  // Read the saved preference after mount, not during render — the server
  // render (and the client's very first paint) has no localStorage to read,
  // so starting from anything but the same default both sides agree on
  // would be a hydration mismatch. The one-frame "flash" back to expanded
  // on reload is the accepted trade-off for that consistency.
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    setCollapsed(localStorage.getItem(COLLAPSE_STORAGE_KEY) === "1");
  }, []);

  // Hovering only ever WIDENS a collapsed sidebar, never narrows an
  // expanded one — a doctor who explicitly expanded it isn't trying to
  // collapse it just by moving the mouse away. `collapsed` (the toggle
  // button's own state) still drives the button's icon/label — hover is
  // purely a visual override on top of it, not a change to the saved
  // preference.
  const [hovering, setHovering] = useState(false);
  const isNarrow = collapsed && !hovering;

  const toggle = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? "1" : "0");
      return next;
    });
    // The toggle button lives inside the same element the hover-to-widen
    // listeners are on, so the mouse is already "hovering" the sidebar at
    // the moment this fires (that's how it got clicked at all). Collapsing
    // without clearing this would render right back to widened — the
    // click would visibly do nothing until the mouse happened to leave —
    // so force it false here; a genuine hover (mouse actually leaving and
    // re-entering) sets it again normally.
    setHovering(false);
  };

  return (
    <aside
      className={cn(
        // sticky + h-dvh + its own overflow-y-auto: the sidebar pins to the
        // viewport and scrolls independently of the page's own (often much
        // taller) content, instead of scrolling away together with it.
        "sticky top-0 hidden h-dvh shrink-0 flex-col overflow-y-auto border-r border-border bg-surface-sunken/60 py-5 transition-[width] duration-200 lg:flex",
        isNarrow ? "w-[68px] px-2" : "w-60 px-3",
      )}
    >
      <div className={cn("mb-6 flex items-center", isNarrow ? "flex-col gap-3" : "justify-between px-2")}>
        <Link href={home} className="flex items-center">
          {isNarrow ? (
            <span className="grid size-8 place-items-center rounded-lg bg-brand text-[13px] font-bold text-on-brand">M</span>
          ) : (
            <Image src="/brand/mrdocly-logo.svg" alt="MrDocly" width={128} height={34} priority />
          )}
        </Link>
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="grid size-7 shrink-0 place-items-center rounded-lg text-ink-faint hover:bg-surface hover:text-ink-soft"
        >
          {collapsed ? <ChevronsRight className="size-4" aria-hidden /> : <ChevronsLeft className="size-4" aria-hidden />}
        </button>
      </div>

      {/* Hover-to-widen is scoped to this wrapper — deliberately NOT the
          whole `<aside>`, which would also cover the toggle button above.
          Collapsing shifts this wrapper's own width under a stationary
          cursor, and Chromium re-synthesizes mouseenter on exactly that
          kind of layout-driven hit-test change (not just real mouse
          movement) — with the button inside the tracked zone, that
          re-fired mouseenter immediately re-widened the sidebar right
          after every collapse click, making the button look broken. */}
      <div
        className="flex flex-1 flex-col overflow-y-auto"
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
      >
        {!isNarrow ? (
          <p className="px-2 pb-2 text-[11px] font-bold uppercase tracking-wide text-ink-muted">{sectionLabel}</p>
        ) : null}

        <nav aria-label={ariaLabel} className="flex flex-col gap-1">
          {items.map((item) => {
            const matchAlso = "matchAlso" in item ? item.matchAlso : undefined;
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href) || (typeof matchAlso === "string" && pathname.startsWith(matchAlso));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                title={isNarrow ? item.label : undefined}
                className={cn(
                  "relative flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition-colors",
                  isNarrow && "justify-center px-0",
                  active
                    ? "bg-brand text-on-brand shadow-[var(--edge-light-strong)]"
                    : "text-ink-soft hover:bg-surface hover:text-ink",
                )}
              >
                <item.icon className="size-4 shrink-0" aria-hidden strokeWidth={2} />
                {isNarrow ? null : <span className="flex-1 truncate">{item.label}</span>}
                <NavBadge count={badges[item.href] ?? 0} active={active} narrow={isNarrow} label={item.label} />
              </Link>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}
