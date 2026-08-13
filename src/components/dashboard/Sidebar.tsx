"use client";

import Link from "next/link";
import Image from "next/image";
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

// "Dashboard" and "Profile" said nothing about what's actually there —
// "Overview" and "Practice Profile" state the aim. The other three were
// already purpose-stating (who's today, who's waiting now, what happened
// before), so they're left alone.
const DOCTOR_NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/patients", label: "Today's Patients", icon: Users },
  { href: "/dashboard/queue", label: "Current Queue", icon: ListOrdered },
  { href: "/dashboard/consultations", label: "Consultation History", icon: History },
  { href: "/dashboard/profile", label: "Practice Profile", icon: UserRound },
];

// Doctor verification lives inside User Management (a doctor's account
// and their verification decision are the same row, not two workflows),
// so there's no separate "Doctors" entry here.
const ADMIN_NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/users", label: "User Management", icon: Users, matchAlso: "/admin/doctors" },
  { href: "/admin/appointments", label: "Appointment Oversight", icon: CalendarDays },
  { href: "/admin/consultations", label: "Consultation Records", icon: ClipboardList },
  { href: "/admin/audit-log", label: "Audit Log", icon: ScrollText },
];

const NAV_BY_ROLE: Record<Role, { home: string; sectionLabel: string; ariaLabel: string; items: typeof DOCTOR_NAV_ITEMS }> = {
  doctor: { home: "/dashboard", sectionLabel: "Doctor Portal", ariaLabel: "Dashboard", items: DOCTOR_NAV_ITEMS },
  admin: { home: "/admin", sectionLabel: "Admin Console", ariaLabel: "Admin", items: ADMIN_NAV_ITEMS },
};

export function Sidebar({ role }: { role: Role }) {
  const pathname = usePathname();
  const { home, sectionLabel, ariaLabel, items } = NAV_BY_ROLE[role];

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface-sunken/60 px-3 py-5 lg:flex">
      <Link href={home} className="mb-6 flex items-center px-2">
        <Image src="/brand/mrdocly-logo.svg" alt="MrDocly" width={128} height={34} priority />
      </Link>
      <p className="px-2 pb-2 text-[11px] font-bold uppercase tracking-wide text-ink-muted">
        {sectionLabel}
      </p>
      <nav aria-label={ariaLabel} className="flex flex-col gap-1">
        {items.map((item) => {
          const matchAlso = "matchAlso" in item ? item.matchAlso : undefined;
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href) || (matchAlso ? pathname.startsWith(matchAlso) : false);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition-colors",
                active
                  ? "bg-brand text-on-brand shadow-[var(--edge-light-strong)]"
                  : "text-ink-soft hover:bg-surface hover:text-ink",
              )}
            >
              <item.icon className="size-4 shrink-0" aria-hidden strokeWidth={2} />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
