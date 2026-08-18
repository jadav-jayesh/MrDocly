import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireDoctor } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { StatusBadge } from "@/components/ui/Badge";
import { PatientHistory } from "@/components/patients/PatientHistory";
import { getPatientHistory, summarizeHistory } from "@/lib/data/patient-history";

export const metadata: Metadata = { title: "Patient details — MrDocly" };
export const dynamic = "force-dynamic";

export default async function PatientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireDoctor();
  const { id } = await params;

  const appointment = await db.appointment.findUnique({ where: { id } });
  // Ownership check, not just existence — a doctor can only view their own
  // patients' appointments (see the IDOR note in lib/actions/appointments.ts).
  if (!appointment || appointment.doctorId !== user.doctorId) notFound();

  // Every booking this patient has made with this doctor, not just the
  // completed ones — a patient who cancelled twice and rebooked is exactly
  // the patient a doctor wants to recognise before the visit starts.
  const history = await getPatientHistory({
    patientPhone: appointment.patientPhone,
    doctorId: user.doctorId,
  });
  const summary = summarizeHistory(history);

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <Link href="/dashboard/patients" className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-ink-soft hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />
        Back to Today&apos;s Patients
      </Link>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-semibold text-[1.375rem] text-ink">{appointment.patientName}</h1>
          <p className="text-[13.5px] text-ink-muted">
            {appointment.patientPhone} · {appointment.patientAge ?? "—"} yrs
            {appointment.patientGender ? ` · ${appointment.patientGender}` : ""}
          </p>
        </div>
        <StatusBadge status={appointment.status} />
      </div>

      <div className="mx-auto max-w-3xl space-y-5">
        <div>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="text-[15px] font-semibold text-ink">Booking History</h2>
            <p className="text-[12.5px] text-ink-muted">
              {summary.total} booking{summary.total === 1 ? "" : "s"} · {summary.completed} completed
              {summary.cancelled > 0 ? ` · ${summary.cancelled} cancelled` : ""}
              {summary.reschedules > 0
                ? ` · rescheduled ${summary.reschedules} time${summary.reschedules === 1 ? "" : "s"}`
                : ""}
            </p>
          </div>
          <PatientHistory
            entries={history}
            highlightId={appointment.id}
            consultationHref={(id) => `/dashboard/consultation/${id}`}
          />
        </div>
      </div>
    </div>
  );
}
