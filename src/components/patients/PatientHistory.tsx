import Link from "next/link";
import { CalendarClock, History } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import { describeAppointmentEvent, type EventTone } from "@/lib/appointment-events";
import { formatPaise } from "@/lib/payouts";
import type { PatientHistoryEntry } from "@/lib/data/patient-history";

/**
 * One patient's booking history, newest appointment first, each expanded
 * into the events that happened to it.
 *
 * Shared verbatim by the doctor panel and the admin console — the only
 * difference is `showDoctor`, since a doctor already knows whose patient
 * this is and an admin doesn't. Everything else (what counts as an event,
 * how a reschedule reads) must not diverge between the two, or the same
 * booking gets described two different ways depending on who asks.
 */

const DOT_TONES: Record<EventTone, string> = {
  neutral: "bg-border-strong",
  positive: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

function formatSlot(date: Date) {
  return date.toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function AppointmentTimeline({ entry }: { entry: PatientHistoryEntry }) {
  if (entry.events.length === 0) {
    return (
      <p className="text-[13px] text-ink-faint">
        {/* Only ever true for bookings made before the history table existed —
            saying so beats an empty box that reads like a bug. */}
        No recorded activity for this appointment.
      </p>
    );
  }

  return (
    <ol className="space-y-0">
      {entry.events.map((event, index) => {
        const { title, detail, tone } = describeAppointmentEvent(event);
        const isLast = index === entry.events.length - 1;

        return (
          <li key={event.id} className="relative flex gap-3 pb-4 last:pb-0">
            {/* The connecting rail, drawn per-item so the last dot doesn't
                trail a line into empty space. */}
            {!isLast ? (
              <span aria-hidden className="absolute left-[3.5px] top-3 h-full w-px bg-border-strong" />
            ) : null}
            <span
              aria-hidden
              className={cn("relative mt-[5px] size-2 shrink-0 rounded-full", DOT_TONES[tone])}
            />
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-medium leading-snug text-ink">{title}</p>
              {detail ? <p className="mt-0.5 text-[13px] text-ink-muted">{detail}</p> : null}
              <p className="mt-0.5 text-[11.5px] text-ink-faint">
                {event.createdAt.toLocaleString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                  hour12: true,
                })}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function PatientHistory({
  entries,
  showDoctor = false,
  consultationHref,
  highlightId,
}: {
  entries: PatientHistoryEntry[];
  showDoctor?: boolean;
  /** Doctor panel only — admins have no consultation workspace to link into. */
  consultationHref?: (appointmentId: string) => string;
  /**
   * The appointment the viewer arrived from. Without it, a patient with six
   * bookings gets six near-identical cards and no way to tell which one they
   * clicked.
   */
  highlightId?: string;
}) {
  if (entries.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
          <span className="icon-plate icon-plate-brand size-11">
            <History className="size-5" aria-hidden strokeWidth={2} />
          </span>
          <p className="text-[13.5px] text-ink-muted">No bookings on record for this number.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {entries.map((entry) => (
        <Card key={entry.id} className={cn(entry.id === highlightId && "ring-2 ring-brand/30")}>
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-border px-5 py-4">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[14px] font-semibold text-ink">
                <CalendarClock className="size-4 shrink-0 text-ink-muted" aria-hidden />
                {formatSlot(entry.scheduledFor)}
                {entry.id === highlightId ? (
                  <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand">
                    This one
                  </span>
                ) : null}
              </p>
              <p className="mt-0.5 text-[12.5px] text-ink-muted">
                {showDoctor ? `${entry.doctor.user.name} · ` : ""}
                {entry.chiefComplaint || "No complaint recorded"}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {entry.paymentStatus ? <StatusBadge status={entry.paymentStatus} /> : null}
              <StatusBadge status={entry.status} />
            </div>
          </div>

          {/* Two columns once there's room for them. The timeline is the tall
              element and the meta is the short one, so stacking them at full
              page width leaves the whole right half of the card empty. */}
          <CardContent className="grid gap-4 xl:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] xl:gap-8">
            <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-2">
              {[
                ["Token", entry.tokenNumber > 0 ? `#${entry.tokenNumber}` : "—"],
                ["Fee", entry.fee > 0 ? `₹${entry.fee.toLocaleString("en-IN")}` : "—"],
                [
                  "Paid",
                  entry.paymentAmountPaise != null && entry.paymentStatus === "paid"
                    ? formatPaise(entry.paymentAmountPaise)
                    : "—",
                ],
                [
                  "Refunded",
                  entry.refundAmountPaise != null && entry.refundStatus === "completed"
                    ? formatPaise(entry.refundAmountPaise)
                    : "—",
                ],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                    {label}
                  </dt>
                  <dd className="mt-0.5 text-[13.5px] text-ink">{value}</dd>
                </div>
              ))}
            </dl>

              {consultationHref && entry.consultation ? (
                <Link
                  href={consultationHref(entry.id)}
                  className="inline-block text-[13px] font-medium text-brand hover:underline"
                >
                  View consultation notes →
                </Link>
              ) : null}
            </div>

            <div className="border-t border-border pt-4 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0">
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                Activity
              </p>
              <AppointmentTimeline entry={entry} />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
