"use client";

import { useTransition } from "react";
import { Play, X, Users, Eye } from "lucide-react";
import type { Appointment } from "@prisma/client";
import { startConsultationAction, cancelAppointmentAction } from "@/lib/actions/appointments";
import { isFutureDay } from "@/lib/appointment-range";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { Table, type TableColumn } from "@/components/ui/Table";
import Link from "next/link";

/**
 * The rows only. Filters, count and pagination are rendered by the page
 * around this — they are plain links/selects that write to the URL and have
 * no reason to ship as client JavaScript.
 */
export function PatientsTable({
  appointments,
  showDate = false,
}: {
  appointments: Appointment[];
  /** Prefixes the day to each time when the list can span more than one date. */
  showDate?: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const formatWhen = (value: Date) =>
    new Date(value).toLocaleString("en-IN", {
      ...(showDate ? { day: "numeric" as const, month: "short" as const } : {}),
      hour: "numeric",
      minute: "2-digit",
    });

  const onStart = (id: string) => {
    startTransition(async () => {
      const result = await startConsultationAction(id);
      if (result.success) push({ title: "Consultation started", variant: "success" });
      else push({ title: "Couldn't start consultation", description: result.error, variant: "error" });
    });
  };

  const onCancel = (id: string) => {
    if (!confirm("Cancel this appointment?")) return;
    startTransition(async () => {
      const result = await cancelAppointmentAction(id);
      if (result.success) push({ title: "Appointment cancelled", variant: "success" });
      else push({ title: "Couldn't cancel", description: result.error, variant: "error" });
    });
  };

  const columns: TableColumn<Appointment>[] = [
    {
      key: "token",
      // Token and Time both fold into the Patient cell below `sm` — see
      // there. Five columns plus actions cannot fit 390px, and a doctor
      // scanning this list mid-clinic should not have to swipe sideways to
      // find the Start button.
      hideBelow: "sm",
      header: "Token",
      render: (appt) => (
        <span className="grid size-7 place-items-center rounded-lg border border-border bg-surface-sunken text-[12px] font-bold tabular-nums text-ink">
          {appt.tokenNumber}
        </span>
      ),
    },
    {
      key: "patient",
      header: "Patient",
      cellClassName: "font-medium text-ink",
      render: (appt) => (
        <>
          <span className="flex items-baseline gap-1.5">
            {/* The token number leads the line on phones, where its own
                column is hidden — it is how a doctor calls the next patient. */}
            <span className="text-[12px] font-bold tabular-nums text-brand sm:hidden">#{appt.tokenNumber}</span>
            {appt.patientName}
            {/* Walk-ins never went through a slot, so their time is when they
                arrived, not a time anyone agreed to — worth saying on the row
                rather than leaving the doctor to infer it. */}
            {appt.source === "walkin" ? (
              <span className="badge bg-surface-sunken text-ink-muted ring-1 ring-border-strong">Walk-in</span>
            ) : null}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 sm:hidden">
            <span className="text-[12px] tabular-nums text-ink-muted">{formatWhen(appt.scheduledFor)}</span>
            <StatusBadge status={appt.status} />
          </span>
        </>
      ),
    },
    {
      key: "ageGender",
      header: "Age / Gender",
      // md rather than sm: at tablet width the complaint column matters more
      // than age, and both together push actions off the edge.
      hideBelow: "md",
      cellClassName: "text-ink-soft",
      render: (appt) => `${appt.patientAge ?? "—"} ${appt.patientGender ? `· ${appt.patientGender}` : ""}`,
    },
    {
      key: "chiefComplaint",
      header: "Chief Complaint",
      hideBelow: "xl",
      cellClassName: "max-w-[220px] truncate text-ink-soft",
      render: (appt) => appt.chiefComplaint ?? "—",
    },
    {
      key: "time",
      hideBelow: "sm",
      header: showDate ? "When" : "Time",
      cellClassName: "tabular-nums text-ink-soft",
      render: (appt) => formatWhen(appt.scheduledFor),
    },
    {
      key: "status",
      // Rendered inside the Patient cell below `sm` — see there. Token, name,
      // time, status and actions do not fit 390px as five columns.
      hideBelow: "sm",
      header: "Status",
      render: (appt) => <StatusBadge status={appt.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (appt) => (
        // "Details" becomes an icon on phones — it's the secondary action and
        // the widest thing in this column. Start/Continue keep their labels:
        // they're what a doctor taps mid-clinic, and an unlabelled play glyph
        // is a bad thing to guess at with a patient in the room.
        <div className="flex items-center justify-end gap-1.5">
          <Button asChild size="sm" variant="ghost" className="size-9 px-0 sm:size-auto sm:px-4">
            <Link href={`/dashboard/patients/${appt.id}`} aria-label="Patient details" title="Details">
              <Eye className="size-4 sm:hidden" aria-hidden />
              <span className="hidden sm:inline">Details</span>
            </Link>
          </Button>
          {/* Not offered for a later date — the server refuses it too
              (startConsultationAction), this just avoids showing a button
              whose only outcome is an error toast. */}
          {appt.status === "confirmed" && !isFutureDay(appt.scheduledFor) ? (
            <Button size="sm" disabled={isPending} onClick={() => onStart(appt.id)}>
              <Play className="size-3.5" aria-hidden />
              Start
            </Button>
          ) : null}
          {appt.status === "in_consultation" ? (
            <Link href={`/dashboard/consultation/${appt.id}`}>
              <Button size="sm">Continue</Button>
            </Link>
          ) : null}
          {["requested", "confirmed", "payment_pending"].includes(appt.status) ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={isPending}
              onClick={() => onCancel(appt.id)}
              aria-label="Cancel appointment"
              title="Cancel appointment"
              className="size-9 px-0"
            >
              <X className="size-4" aria-hidden />
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <Table
      columns={columns}
      rows={appointments}
      rowKey={(a) => a.id}
      emptyMessage="No appointments match these filters."
      emptyIcon={Users}
      bare
    />
  );
}
