import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { getAppointments } from "@/lib/data/oversight";
import { APPOINTMENT_STATUS_FILTERS } from "@/lib/constants/oversight";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import { StatusFilterSelect } from "@/components/admin/StatusFilterSelect";

export const metadata: Metadata = { title: "Appointments — MrDocly Admin" };
export const dynamic = "force-dynamic";

export default async function AppointmentsOversightPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdmin();
  const { status = "all" } = await searchParams;
  const appointments = await getAppointments(status);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Appointments</h1>
        <p className="text-[13.5px] text-ink-muted">
          Cross-doctor view, most recent 100. Read-only — doctors manage their own queue and
          cancellations from the doctor panel.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <p className="text-[13.5px] text-ink-muted">{appointments.length} appointment(s)</p>
          <StatusFilterSelect
            paramName="status"
            defaultValue="all"
            options={APPOINTMENT_STATUS_FILTERS}
            label="Filter by status"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-surface-sunken/60 text-[11px] uppercase tracking-wide text-ink-muted">
                <th scope="col" className="px-5 py-2.5 font-semibold">Doctor</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Patient</th>
                <th scope="col" className="hidden px-3 py-2.5 font-semibold sm:table-cell">Scheduled</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {appointments.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-10 text-center text-[13.5px] text-ink-muted">
                    No appointments match this filter.
                  </td>
                </tr>
              ) : (
                appointments.map((appt) => (
                  <tr key={appt.id} className="border-t border-border text-[13.5px]">
                    <td className="px-5 py-3 font-medium text-ink">{appt.doctor.user.name}</td>
                    <td className="px-3 py-3 text-ink-soft">{appt.patientName}</td>
                    <td className="hidden px-3 py-3 tabular-nums text-ink-soft sm:table-cell">
                      {new Date(appt.scheduledFor).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={appt.status} />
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
