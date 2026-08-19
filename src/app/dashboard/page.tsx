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
  IndianRupee,
  Star,
  CalendarClock,
} from "lucide-react";
import { requireDoctor } from "@/lib/auth/guards";
import { getDashboardStats, getUpcomingAppointments } from "@/lib/data/dashboard";
import { getPlatformReviewForDoctor } from "@/lib/data/platform-reviews";
import { initials } from "@/lib/format";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { RatePlatformCard } from "@/components/dashboard/RatePlatformCard";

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
    label: "Appointments",
    description: "Today, upcoming & past",
    icon: Users,
    plate: "icon-plate-accent",
  },
  {
    href: "/dashboard/patients?type=consultations",
    label: "Consultation Notes",
    description: "Past visits & prescriptions",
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

function isToday(value: Date): boolean {
  const now = new Date();
  return new Date(value).toDateString() === now.toDateString();
}

export default async function DashboardPage() {
  const user = await requireDoctor();
  const today = new Date();
  const [stats, upcoming, platformReview] = await Promise.all([
    getDashboardStats(user.doctorId, today),
    getUpcomingAppointments(user.doctorId),
    getPlatformReviewForDoctor(user.doctorId),
  ]);

  return (
    <div className="mx-auto max-w-8xl space-y-6">
      {/* Header banner — same icon-plate gradient language as the rest of
          the app, just stretched into a full-width band, so the page opens
          with a real "this is your practice" moment instead of a bare
          h1/date pair. */}
      <div
        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5"
        style={{
          borderColor: "color-mix(in srgb, var(--brand) 16%, transparent)",
          backgroundImage:
            "linear-gradient(135deg, var(--brand-soft) 0%, #ffffff 55%, var(--brand-soft) 130%)",
          boxShadow: "var(--edge-light), var(--shadow-xs)",
        }}
      >
        <div className="flex items-center gap-4">
          {stats.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- locally-uploaded file under public/
            <img src={stats.photoUrl} alt="" className="size-14 shrink-0 rounded-full object-cover ring-2 ring-white" />
          ) : (
            <div className="grid size-14 shrink-0 place-items-center rounded-full bg-brand text-[17px] font-bold text-white ring-2 ring-white">
              {initials(user.name, "DR")}
            </div>
          )}
          <div>
            <p className="text-[13px] text-ink-muted">Welcome back,</p>
            <h1 className="font-semibold text-[1.375rem] text-ink">{user.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {stats.specialty ? <span className="text-[12.5px] text-ink-soft">{stats.specialty}</span> : null}
              {user.verificationStatus ? <StatusBadge status={user.verificationStatus} /> : null}
            </div>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <p className="flex items-center gap-1.5 text-[13px] text-ink-muted">
            <CalendarClock className="size-3.5" aria-hidden />
            {today.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <Link href="/dashboard/queue">
            <Button size="sm">
              View Queue
              <ArrowRight className="size-3.5" aria-hidden />
            </Button>
          </Link>
        </div>
      </div>

      <div>
        <h2 className="mb-2.5 text-[12.5px] font-semibold uppercase tracking-wide text-ink-faint">Today</h2>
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
      </div>

      <div>
        <h2 className="mb-2.5 text-[12.5px] font-semibold uppercase tracking-wide text-ink-faint">
          Practice performance
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Card className="flex items-center gap-4 p-4">
            <span className="icon-plate icon-plate-success size-11 shrink-0">
              <IndianRupee className="size-5" aria-hidden strokeWidth={2} />
            </span>
            <div>
              <p className="font-semibold text-[1.5rem] tabular-nums text-ink">₹{stats.revenueToday}</p>
              <p className="text-[12.5px] text-ink-muted">Today&apos;s revenue, from confirmed &amp; completed visits</p>
            </div>
          </Card>

          <Link href="/dashboard/profile?tab=reviews" className="card card-interactive flex items-center gap-4 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30">
            <span className="icon-plate icon-plate-warning size-11 shrink-0">
              <Star className="size-5" aria-hidden strokeWidth={2} />
            </span>
            <div>
              <p className="font-semibold text-[1.5rem] tabular-nums text-ink">
                {stats.rating != null ? stats.rating.toFixed(1) : "—"}
                <span className="ml-1 text-[13px] font-normal text-ink-muted">/ 5</span>
              </p>
              <p className="text-[12.5px] text-ink-muted">
                {stats.reviewCount > 0 ? `From ${stats.reviewCount} patient review${stats.reviewCount === 1 ? "" : "s"}` : "No reviews yet"}
              </p>
            </div>
          </Link>
        </div>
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
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <h2 className="text-[15px] font-semibold text-ink">Upcoming appointments</h2>
            <Link
              href="/dashboard/patients?range=upcoming"
              className="text-[12.5px] font-medium text-brand hover:underline"
            >
              View all
            </Link>
          </div>
          <CardContent className="p-0">
            {upcoming.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
                <span className="icon-plate icon-plate-brand size-11">
                  <CalendarClock className="size-5" aria-hidden strokeWidth={2} />
                </span>
                <p className="text-[13.5px] text-ink-muted">Nothing scheduled from here on.</p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {upcoming.map((appt) => (
                  <li key={appt.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-[12px] font-bold text-brand">
                      {initials(appt.patientName, "DR")}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-medium text-ink">{appt.patientName}</p>
                      <p className="truncate text-[12px] text-ink-muted">{appt.chiefComplaint ?? "—"}</p>
                    </div>
                    {/* The day is shown for anything that is not today — this
                        list now runs past midnight, so a bare time would read
                        as "in the next few hours" when it is next Tuesday. */}
                    <p className="shrink-0 text-[12.5px] tabular-nums text-ink-soft">
                      {new Date(appt.scheduledFor).toLocaleString("en-IN", {
                        ...(isToday(appt.scheduledFor) ? {} : { day: "numeric", month: "short" }),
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

      <RatePlatformCard existing={platformReview} />
    </div>
  );
}
