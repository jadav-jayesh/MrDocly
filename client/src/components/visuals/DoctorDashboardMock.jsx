import { ArrowRight } from "lucide-react";
import { LogoWordmark } from "@/components/layout/Logo.jsx";
import { Icon } from "@/components/ui/Icon.jsx";
import { cn } from "@/lib/cn.js";

/**
 * A stylised view of the doctor dashboard.
 *
 * Not a screenshot — a screenshot of a dev database ages badly and leaks
 * whatever seed data happened to be in it. This renders the same structure
 * instead: the same sidebar sections in the same order, the same four stat
 * tiles, and the same appointment-table columns and status labels the
 * design specifies. Patient names are fictional.
 */
const NAV_ITEMS = [
  { label: "Dashboard", icon: "LayoutDashboard", active: true },
  { label: "Appointments", icon: "CalendarCheck" },
  { label: "Availability", icon: "Users" },
  { label: "Services & Fees", icon: "ListChecks" },
  { label: "Earnings", icon: "Wallet" },
  { label: "Settings", icon: "Settings" },
  { label: "Logout", icon: "LogOut" },
];

// Short labels on purpose: the tiles are ~80px wide, so "Today's
// Appointments" only ever rendered as "Today…".
const STATS = [
  { label: "Today", value: "12", trend: true },
  { label: "Upcoming", value: "18" },
  { label: "Completed", value: "36" },
  { label: "Earnings", value: "₹24,500", note: "This Month", accent: true },
];

// No "Type" column: every row in this product is a consultation, so it was a
// column of identical values crushing the four that carry information — at
// 1280–1600 the panel is only ~380px wide and the cells collided.
const ROWS = [
  { time: "10:30 AM", patient: "Riya Sharma", speciality: "General Surgery", amount: "₹600", status: "Confirmed" },
  { time: "12:15 PM", patient: "Kajal Shah", speciality: "General Surgery", amount: "₹600", status: "Confirmed" },
  { time: "04:30 PM", patient: "Neha Desai", speciality: "General Surgery", amount: "₹600", status: "Pending" },
];

const STATUS_CLASS = {
  Confirmed: "bg-success-soft text-success",
  Pending: "bg-danger-soft text-danger",
};

export function DoctorDashboardMock() {
  return (
    // Lifted a step above a plain card: this stands in for a screenshot of
    // the dashboard, so it should read as a window floating over the panel
    // rather than as another content card inside it.
    // Sized against its own width, not the viewport's: this mock sits in the
    // narrow column of a two-column panel, so viewport breakpoints told it it
    // was 1440px wide while it was actually ~380px — which is how four stat
    // tiles and six table columns ended up crushed into each other.
    <div className="card @container flex min-w-0 overflow-hidden rounded-2xl shadow-[var(--edge-light),var(--shadow-raised)]">
      <div className="hidden w-[8.5rem] shrink-0 flex-col gap-0.5 border-r border-border bg-surface p-2.5 @[22rem]:flex">
        <span className="mb-2 flex items-center px-1.5">
          <LogoWordmark className="text-[13px]" />
        </span>

        {NAV_ITEMS.map((item) => (
          <span
            key={item.label}
            className={cn(
              "flex items-center gap-2 rounded-lg px-1.5 py-1.5 text-[10.5px] font-medium",
              item.active ? "bg-brand-soft text-brand" : "text-ink-muted",
            )}
          >
            <Icon name={item.icon} className="size-3.5 shrink-0" strokeWidth={1.8} />
            <span className="truncate">{item.label}</span>
          </span>
        ))}
      </div>

      <div className="min-w-0 flex-1 bg-surface-sunken/40">
        <div className="px-3 pb-2.5 pt-3">
          <p className="text-[12px] font-bold text-ink">Welcome Dr. Chetan</p>
          <p className="mt-0.5 text-[9.5px] text-ink-muted">Here's what's happening today.</p>
          <span aria-hidden className="mt-1.5 block h-[3px] w-6 rounded-full bg-brand" />
        </div>

        <div className="grid grid-cols-2 gap-1.5 px-3 pb-3 @[34rem]:grid-cols-4">
          {STATS.map((stat) => (
            <div
              key={stat.label}
              className="rounded-lg border border-border bg-surface px-2 py-1.5 shadow-[var(--edge-light)]"
            >
              <p className="truncate text-[8px] leading-tight text-ink-muted">{stat.label}</p>
              <p
                className={cn(
                  "mt-0.5 font-display text-[13px] leading-none",
                  stat.accent ? "text-brand" : "text-ink",
                )}
              >
                {stat.value}
              </p>
              {stat.note ? (
                <p className="mt-0.5 text-[7.5px] leading-tight text-ink-faint">{stat.note}</p>
              ) : null}
              {stat.trend ? (
                <span aria-hidden className="mt-1 block h-[3px] w-3.5 rounded-full bg-brand/70" />
              ) : null}
            </div>
          ))}
        </div>

        <div className="border-t border-border bg-surface px-3 py-3">
          <p className="text-[11px] font-bold text-ink">Upcoming Appointments</p>

          <table className="mt-2 w-full table-fixed text-left">
            <caption className="sr-only">
              Illustration of the doctor dashboard's upcoming appointments table.
            </caption>
            <thead>
              <tr className="text-[8px] uppercase tracking-wide text-ink-muted">
                <th scope="col" className="w-[26%] pb-1.5 pr-1.5 font-semibold">Time</th>
                <th scope="col" className="w-[28%] pb-1.5 pr-1.5 font-semibold">Patient</th>
                <th scope="col" className="hidden w-[26%] pb-1.5 pr-1.5 font-semibold @[38rem]:table-cell">
                  Speciality
                </th>
                <th scope="col" className="w-[20%] pb-1.5 pr-1.5 font-semibold">Amount</th>
                <th scope="col" className="w-[26%] pb-1.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="text-[9px] text-ink-soft">
              {ROWS.map((row) => (
                <tr key={row.time} className="border-t border-border">
                  <td className="truncate py-1.5 pr-1.5 tabular-nums">{row.time}</td>
                  <td className="truncate py-1.5 pr-1.5 font-medium text-ink">{row.patient}</td>
                  <td className="hidden truncate py-1.5 pr-1.5 @[38rem]:table-cell">{row.speciality}</td>
                  <td className="truncate py-1.5 pr-1.5 tabular-nums">{row.amount}</td>
                  <td className="py-1.5">
                    <span
                      className={cn(
                        "inline-block rounded-full px-1.5 py-0.5 text-[8px] font-semibold",
                        STATUS_CLASS[row.status],
                      )}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <span className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-brand/40 px-2.5 py-1.5 text-[9.5px] font-semibold text-brand">
            View All Appointments
            <ArrowRight aria-hidden className="size-2.5" strokeWidth={2.4} />
          </span>
        </div>
      </div>
    </div>
  );
}
