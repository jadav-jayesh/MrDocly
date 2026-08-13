import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { getConsultations } from "@/lib/data/oversight";
import { CONSULTATION_STATUS_FILTERS } from "@/lib/constants/oversight";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import { StatusFilterSelect } from "@/components/admin/StatusFilterSelect";

export const metadata: Metadata = { title: "Consultations — MrDocly Admin" };
export const dynamic = "force-dynamic";

export default async function ConsultationsOversightPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdmin();
  const { status = "all" } = await searchParams;
  const consultations = await getConsultations(status);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Consultations</h1>
        <p className="text-[13.5px] text-ink-muted">
          Cross-doctor clinical record view, most recent 100. Read-only.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <p className="text-[13.5px] text-ink-muted">{consultations.length} consultation(s)</p>
          <StatusFilterSelect
            paramName="status"
            defaultValue="all"
            options={CONSULTATION_STATUS_FILTERS}
            label="Filter by status"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-surface-sunken/60 text-[11px] uppercase tracking-wide text-ink-muted">
                <th scope="col" className="px-5 py-2.5 font-semibold">Doctor</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Patient</th>
                <th scope="col" className="hidden px-3 py-2.5 font-semibold md:table-cell">Assessment</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {consultations.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-10 text-center text-[13.5px] text-ink-muted">
                    No consultations match this filter.
                  </td>
                </tr>
              ) : (
                consultations.map((c) => (
                  <tr key={c.id} className="border-t border-border text-[13.5px]">
                    <td className="px-5 py-3 font-medium text-ink">{c.doctor.user.name}</td>
                    <td className="px-3 py-3 text-ink-soft">{c.appointment.patientName}</td>
                    <td className="hidden max-w-[280px] truncate px-3 py-3 text-ink-soft md:table-cell">
                      {c.assessment ?? "—"}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={c.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
