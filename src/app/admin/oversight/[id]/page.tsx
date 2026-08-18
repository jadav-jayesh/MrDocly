import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { StatusBadge } from "@/components/ui/Badge";
import { PatientHistory } from "@/components/patients/PatientHistory";
import { getPatientHistory, summarizeHistory } from "@/lib/data/patient-history";

export const metadata: Metadata = { title: "Patient history — MrDocly Admin" };
export const dynamic = "force-dynamic";

/**
 * The admin's answer to "what actually happened to this patient's booking?"
 *
 * Keyed on an appointment id rather than the phone number, even though the
 * history itself is per-phone: it keeps the drill-down a plain link from the
 * oversight table, and keeps raw phone numbers out of URLs (which end up in
 * server logs, referrers, and browser history).
 *
 * Unlike the doctor's copy of this page, the query is deliberately NOT
 * scoped to one doctor — an admin fielding "I booked, paid, and nobody saw
 * me" needs the whole picture, including the visit the patient made to a
 * different doctor last month.
 */
export default async function AdminPatientHistoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const appointment = await db.appointment.findUnique({
    where: { id },
    include: { doctor: { include: { user: true } } },
  });
  if (!appointment) notFound();

  const history = await getPatientHistory({ patientPhone: appointment.patientPhone });
  const summary = summarizeHistory(history);

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <Link
        href="/admin/oversight"
        className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-ink-soft hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to Oversight
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-semibold text-[1.375rem] text-ink">{appointment.patientName}</h1>
          <p className="text-[13.5px] text-ink-muted">
            {appointment.patientPhone} · {appointment.patientAge ?? "—"} yrs
            {appointment.patientGender ? ` · ${appointment.patientGender}` : ""}
          </p>
        </div>
        <StatusBadge status={appointment.status} />
      </div>

      <div className="mx-auto max-w-3xl">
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
        <PatientHistory entries={history} showDoctor highlightId={appointment.id} />
      </div>
    </div>
  );
}
