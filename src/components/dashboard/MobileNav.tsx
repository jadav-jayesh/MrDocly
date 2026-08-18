"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  ListOrdered,
  UserRound,
  Wallet,
  CalendarDays,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { Role } from "@/lib/auth/roles";

// Mirrors the sidebar exactly (see Sidebar.tsx). It used to drop Earnings
// entirely, which made a doctor's own money desktop-only; consultations and
// reviews became views of Appointments and Profile, freeing the slot.
const DOCTOR_NAV_ITEMS = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/queue", label: "Queue", icon: ListOrdered },
  { href: "/dashboard/patients", label: "Appointments", icon: Users, matchAlso: "/dashboard/consultations" },
  { href: "/dashboard/earnings", label: "Earnings", icon: Wallet },
  { href: "/dashboard/profile", label: "Profile", icon: UserRound, matchAlso: "/dashboard/reviews" },
];

// Mirrors the sidebar (see Sidebar.tsx). Payouts was missing entirely, which
// left an admin unable to approve a payout account from a phone — the one
// admin job most likely to be done away from a desk.
const ADMIN_NAV_ITEMS = [
  { href: "/admin", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/admin/users", label: "Doctors", icon: Users, matchAlso: "/admin/doctors" },
  { href: "/admin/oversight", label: "Oversight", icon: CalendarDays, matchAlso: "/admin/audit-log" },
  { href: "/admin/payouts", label: "Payouts", icon: Wallet },
  { href: "/admin/settings", label: "Settings", icon: Settings, matchAlso: "/admin/profile" },
];

const NAV_BY_ROLE: Record<Role, { ariaLabel: string; items: typeof DOCTOR_NAV_ITEMS }> = {
  doctor: { ariaLabel: "Dashboard", items: DOCTOR_NAV_ITEMS },
  admin: { ariaLabel: "Admin", items: ADMIN_NAV_ITEMS },
};

export function MobileNav({ role, badges = {} }: { role: Role; badges?: Record<string, number> }) {
  const pathname = usePathname();
  const { ariaLabel, items } = NAV_BY_ROLE[role];

  return (
    <nav
      aria-label={ariaLabel}
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-surface/95 backdrop-blur-xl lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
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
            className={cn(
              "flex flex-1 flex-col items-center gap-1 py-2.5 text-[10.5px] font-medium",
              active ? "text-brand" : "text-ink-muted",
            )}
          >
            <span className="relative">
              <item.icon className="size-5" aria-hidden strokeWidth={active ? 2.4 : 2} />
              {/* A dot, not a number: the bar's five slots are ~78px wide on a
                  small phone, and a count pill either clips the label or
                  overlaps its neighbour. */}
              {/* The dot is decoration; the count is announced as part of the
                  link's own name, so it reads "Doctors, 2 waiting" rather
                  than the dot's label landing in front of the label. */}
              {(badges[item.href] ?? 0) > 0 ? (
                <span aria-hidden className="absolute -right-1.5 -top-0.5 size-2 rounded-full bg-warning" />
              ) : null}
            </span>
            {item.label}
            {(badges[item.href] ?? 0) > 0 ? (
              <span className="sr-only">, {badges[item.href]} waiting</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
