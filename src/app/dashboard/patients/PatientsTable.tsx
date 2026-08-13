"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Play, X } from "lucide-react";
import type { Appointment } from "@prisma/client";
import { PATIENT_STATUS_FILTERS } from "@/lib/constants/patients";
import { startConsultationAction, cancelAppointmentAction } from "@/lib/actions/appointments";
import { Select } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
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

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <p className="text-[13.5px] text-ink-muted">{appointments.length} appointment(s)</p>
        <Select
          value={status}
          onChange={(e) => onFilterChange(e.target.value)}
          className="w-auto"
          aria-label="Filter by status"
        >
          {PATIENT_STATUS_FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </Select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-surface-sunken/60 text-[11px] uppercase tracking-wide text-ink-muted">
              <th scope="col" className="px-5 py-2.5 font-semibold">Token</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Patient</th>
              <th scope="col" className="hidden px-3 py-2.5 font-semibold sm:table-cell">Age / Gender</th>
              <th scope="col" className="hidden px-3 py-2.5 font-semibold md:table-cell">Chief Complaint</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Time</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Status</th>
              <th scope="col" className="px-5 py-2.5 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {appointments.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-[13.5px] text-ink-muted">
                  No appointments match this filter.
                </td>
              </tr>
            ) : (
              appointments.map((appt) => (
                <tr key={appt.id} className="border-t border-border text-[13.5px] hover:bg-surface-sunken/50">
                  <td className="px-5 py-3">
                    <span className="grid size-7 place-items-center rounded-lg border border-border bg-surface-sunken text-[12px] font-bold tabular-nums text-ink">
                      {appt.tokenNumber}
                    </span>
                  </td>
                  <td className="px-3 py-3 font-medium text-ink">{appt.patientName}</td>
                  <td className="hidden px-3 py-3 text-ink-soft sm:table-cell">
                    {appt.patientAge ?? "—"} {appt.patientGender ? `· ${appt.patientGender}` : ""}
                  </td>
                  <td className="hidden max-w-[220px] truncate px-3 py-3 text-ink-soft md:table-cell">
                    {appt.chiefComplaint ?? "—"}
                  </td>
                  <td className="px-3 py-3 tabular-nums text-ink-soft">
                    {new Date(appt.scheduledFor).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={appt.status} />
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/dashboard/patients/${appt.id}`}>Details</Link>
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
                        >
                          <X className="size-3.5" aria-hidden />
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
