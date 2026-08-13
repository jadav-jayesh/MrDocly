import type { Metadata } from "next";
import Link from "next/link";
import {
  Users,
  CheckCircle2,
  Stethoscope,
  Clock,
  ListOrdered,
  ArrowRight,
  ChevronRight,
  History,
  UserRound,
} from "lucide-react";
import { requireDoctor } from "@/lib/auth/guards";
import { getDashboardStats, getUpcomingAppointments } from "@/lib/data/dashboard";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Dashboard — MrDocly" };
export const dynamic = "force-dynamic";

const STAT_CARDS = [
  { key: "total", label: "Total Patients", icon: Users, plate: "icon-plate-brand" },
  { key: "completed", label: "Completed", icon: CheckCircle2, plate: "icon-plate-success" },
  { key: "inConsultation", label: "In Consultation", icon: Stethoscope, plate: "icon-plate-accent" },
  { key: "pending", label: "Pending", icon: Clock, plate: "icon-plate-warning" },
] as const;

const QUICK_ACTIONS = [
  {
    href: "/dashboard/queue",
    label: "Current Queue",
    description: "See who's waiting now",
    icon: ListOrdered,
    plate: "icon-plate-brand",
  },
  {
    href: "/dashboard/patients",
    label: "Today's Patients",
    description: "Everyone booked today",
    icon: Users,
    plate: "icon-plate-accent",
  },
  {
    href: "/dashboard/consultations",
    label: "Consultation History",
    description: "Past visits & notes",
    icon: History,
    plate: "icon-plate-success",
  },
  {
    href: "/dashboard/profile",
    label: "Practice Profile",
    description: "Fee, hours & details",
    icon: UserRound,
    plate: "icon-plate-warning",
  },
] as const;

export default async function DashboardPage() {
  const user = await requireDoctor();
  const today = new Date();
  const [stats, upcoming] = await Promise.all([
    getDashboardStats(user.doctorId, today),
    getUpcomingAppointments(user.doctorId, today),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-semibold text-[1.375rem] text-ink">Today&apos;s overview</h1>
          <p className="text-[13.5px] text-ink-muted">
            {today.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
          </p>
        </div>
        <Link href="/dashboard/queue">
          <Button size="sm">
            View Queue
            <ArrowRight className="size-3.5" aria-hidden />
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STAT_CARDS.map((stat) => (
          <Card key={stat.key} className="p-4">
            <span className={`icon-plate size-9 ${stat.plate}`}>
              <stat.icon className="size-[18px]" aria-hidden strokeWidth={2} />
            </span>
            <p className="mt-3 font-semibold text-[1.5rem] tabular-nums text-ink">{stats[stat.key]}</p>
            <p className="text-[12.5px] text-ink-muted">{stat.label}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-[15px] font-semibold text-ink">Quick actions</h2>
          </div>
          <CardContent className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {QUICK_ACTIONS.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="card card-interactive group flex items-center gap-3 p-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
              >
                <span className={`icon-plate size-10 shrink-0 ${action.plate}`}>
                  <action.icon className="size-[18px]" aria-hidden strokeWidth={2} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold text-ink">{action.label}</p>
                  <p className="truncate text-[11.5px] text-ink-muted">{action.description}</p>
                </div>
                <ChevronRight
                  className="size-4 shrink-0 text-ink-faint transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink-soft"
                  aria-hidden
                />
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-[15px] font-semibold text-ink">Upcoming appointments</h2>
          </div>
          <CardContent className="p-0">
            {upcoming.length === 0 ? (
              <p className="px-5 py-8 text-center text-[13.5px] text-ink-muted">
                Nothing scheduled for the rest of today.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {upcoming.map((appt) => (
                  <li key={appt.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-medium text-ink">{appt.patientName}</p>
                      <p className="text-[12px] text-ink-muted">{appt.chiefComplaint ?? "—"}</p>
                    </div>
                    <p className="shrink-0 text-[12.5px] tabular-nums text-ink-soft">
                      {new Date(appt.scheduledFor).toLocaleTimeString("en-IN", {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
