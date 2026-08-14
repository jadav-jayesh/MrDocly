import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, History } from "lucide-react";
import { requireDoctor } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";

export const metadata: Metadata = { title: "Patient details — MrDocly" };
export const dynamic = "force-dynamic";

export default async function PatientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireDoctor();
  const { id } = await params;

  const appointment = await db.appointment.findUnique({ where: { id } });
  // Ownership check, not just existence — a doctor can only view their own
  // patients' appointments (see the IDOR note in lib/actions/appointments.ts).
  if (!appointment || appointment.doctorId !== user.doctorId) notFound();

  const previousVisits = await db.appointment.findMany({
    where: {
      doctorId: user.doctorId,
      patientPhone: appointment.patientPhone,
      id: { not: appointment.id },
      status: "completed",
    },
    orderBy: { scheduledFor: "desc" },
    take: 10,
  });

  const rows: [string, string][] = [
    ["Status", appointment.status],
    ["Requested", new Date(appointment.createdAt).toLocaleString("en-IN")],
    ["Scheduled for", new Date(appointment.scheduledFor).toLocaleString("en-IN")],
    ["Chief complaint", appointment.chiefComplaint ?? "—"],
    ["Phone", appointment.patientPhone],
  ];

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
            Token #{appointment.tokenNumber} · {appointment.patientAge ?? "—"} yrs
            {appointment.patientGender ? ` · ${appointment.patientGender}` : ""}
          </p>
        </div>
        <StatusBadge status={appointment.status} />
      </div>

      <div className="mx-auto max-w-3xl space-y-5">
        <Card>
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-[15px] font-semibold text-ink">Current Appointment</h2>
          </div>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                  {label}
                </dt>
                <dd className="mt-0.5 text-[13.5px] text-ink">{value}</dd>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-[15px] font-semibold text-ink">Previous Visits</h2>
          </div>
          <CardContent className="p-0">
            {previousVisits.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-5 py-8 text-center">
                <span className="icon-plate icon-plate-brand size-11">
                  <History className="size-5" aria-hidden strokeWidth={2} />
                </span>
                <p className="text-[13.5px] text-ink-muted">
                  No previous completed visits with this patient.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {previousVisits.map((visit) => (
                  <li key={visit.id} className="px-5 py-3 text-[13.5px]">
                    <p className="font-medium text-ink">
                      {new Date(visit.scheduledFor).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                    <p className="text-ink-muted">{visit.chiefComplaint ?? "—"}</p>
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
