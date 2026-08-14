"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  ListOrdered,
  History,
  UserRound,
  CalendarDays,
  ClipboardList,
  ScrollText,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { Role } from "@/lib/auth/roles";

const DOCTOR_NAV_ITEMS = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/patients", label: "Patients", icon: Users },
  { href: "/dashboard/queue", label: "Queue", icon: ListOrdered },
  { href: "/dashboard/consultations", label: "History", icon: History },
  { href: "/dashboard/profile", label: "Profile", icon: UserRound },
];

// Doctor verification merged into Users (see Sidebar.tsx) freed a slot —
// all five sections fit without cramping mobile touch targets.
const ADMIN_NAV_ITEMS = [
  { href: "/admin", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/admin/users", label: "Doctors", icon: Users, matchAlso: "/admin/doctors" },
  { href: "/admin/appointments", label: "Appts", icon: CalendarDays },
  { href: "/admin/consultations", label: "Records", icon: ClipboardList },
  { href: "/admin/audit-log", label: "Audit", icon: ScrollText },
];

const NAV_BY_ROLE: Record<Role, { ariaLabel: string; items: typeof DOCTOR_NAV_ITEMS }> = {
  doctor: { ariaLabel: "Dashboard", items: DOCTOR_NAV_ITEMS },
  admin: { ariaLabel: "Admin", items: ADMIN_NAV_ITEMS },
};

export function MobileNav({ role }: { role: Role }) {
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
            <item.icon className="size-5" aria-hidden strokeWidth={active ? 2.4 : 2} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
