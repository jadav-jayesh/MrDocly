import type { Metadata } from "next";
import { requireDoctor } from "@/lib/auth/guards";
import { getTodaysPatients } from "@/lib/data/patients";
import { PatientsTable } from "./PatientsTable";

export const metadata: Metadata = { title: "Today's Patients — MrDocly" };
export const dynamic = "force-dynamic";

export default async function PatientsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const user = await requireDoctor();
  const { status = "active" } = await searchParams;
  const appointments = await getTodaysPatients(user.doctorId, status);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Today&apos;s Patients</h1>
        <p className="text-[13.5px] text-ink-muted">
          Every patient who booked you on WhatsApp — start their consultation, cancel, or mark a
          visit complete.
        </p>
      </div>
      <PatientsTable appointments={appointments} />
    </div>
  );
}
