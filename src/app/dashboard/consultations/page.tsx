import type { Metadata } from "next";
import { requireDoctor } from "@/lib/auth/guards";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Consultation History — MrDocly" };
export const dynamic = "force-dynamic";

function prescriptionCount(raw: string): number {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

export default async function ConsultationsPage() {
  const user = await requireDoctor();

  const consultations = await db.consultation.findMany({
    where: { doctorId: user.doctorId, status: "completed" },
    include: { appointment: true },
    orderBy: { completedAt: "desc" },
    take: 100,
  });

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Consultation History</h1>
        <p className="text-[13.5px] text-ink-muted">
          {consultations.length} consultation(s) · Past consultations, notes, and prescriptions.
        </p>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-surface-sunken/60 text-[11px] uppercase tracking-wide text-ink-muted">
                <th scope="col" className="px-5 py-2.5 font-semibold">Date</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Patient</th>
                <th scope="col" className="hidden px-3 py-2.5 font-semibold md:table-cell">Diagnosis</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Prescription</th>
                <th scope="col" className="hidden px-3 py-2.5 font-semibold lg:table-cell">Notes</th>
              </tr>
            </thead>
            <tbody>
              {consultations.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-[13.5px] text-ink-muted">
                    No completed consultations yet.
                  </td>
                </tr>
              ) : (
                consultations.map((c) => (
                  <tr key={c.id} className="border-t border-border text-[13.5px]">
                    <td className="px-5 py-3 tabular-nums text-ink-soft">
                      {c.completedAt
                        ? new Date(c.completedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
                        : "—"}
                    </td>
                    <td className="px-3 py-3 font-medium text-ink">{c.appointment.patientName}</td>
                    <td className="hidden max-w-[220px] truncate px-3 py-3 text-ink-soft md:table-cell">
                      {c.assessment || "—"}
                    </td>
                    <td className="px-3 py-3 tabular-nums text-ink-soft">
                      {prescriptionCount(c.prescription)} item(s)
                    </td>
                    <td className="hidden max-w-[240px] truncate px-3 py-3 text-ink-soft lg:table-cell">
                      {c.consultationSummary || "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
