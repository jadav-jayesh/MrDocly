"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Play, X, Users, Eye } from "lucide-react";
import type { Appointment } from "@prisma/client";
import { PATIENT_STATUS_FILTERS } from "@/lib/constants/patients";
import { startConsultationAction, cancelAppointmentAction } from "@/lib/actions/appointments";
import { Select } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { Table, type TableColumn } from "@/components/ui/Table";
import Link from "next/link";

const ACTIONABLE = new Set(["confirmed", "in_consultation"]);

export function PatientsTable({ appointments }: { appointments: Appointment[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const status = searchParams.get("status") ?? "active";

  const onFilterChange = (value: string) => {
    const params = new URLSearchParams(searchParams);
    params.set("status", value);
    router.push(`/dashboard/patients?${params.toString()}`);
  };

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
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 sm:hidden">
            <span className="text-[12px] tabular-nums text-ink-muted">
              {new Date(appt.scheduledFor).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
            </span>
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
      header: "Time",
      cellClassName: "tabular-nums text-ink-soft",
      render: (appt) => new Date(appt.scheduledFor).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }),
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
          {ACTIONABLE.has(appt.status) && appt.status === "confirmed" ? (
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
    <div className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-border px-5 py-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <p className="text-[13.5px] text-ink-muted">{appointments.length} appointment(s)</p>
        <Select
          value={status}
          onChange={(e) => onFilterChange(e.target.value)}
          className="w-full sm:w-auto"
          aria-label="Filter by status"
        >
          {PATIENT_STATUS_FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </Select>
      </div>

      <Table
        columns={columns}
        rows={appointments}
        rowKey={(a) => a.id}
        emptyMessage="No appointments match this filter."
        emptyIcon={Users}
        bare
      />
    </div>
  );
}
