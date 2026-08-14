import type { Metadata } from "next";
import { History } from "lucide-react";
import { requireDoctor } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { Pager } from "@/components/ui/Pager";
import { Table, type TableColumn } from "@/components/ui/Table";

export const metadata: Metadata = { title: "Consultation History — MrDocly" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

function prescriptionCount(raw: string): number {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

export default async function ConsultationsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await requireDoctor();
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);

  const [consultations, consultationCount] = await Promise.all([
    db.consultation.findMany({
      where: { doctorId: user.doctorId, status: "completed" },
      include: { appointment: true },
      orderBy: { completedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.consultation.count({ where: { doctorId: user.doctorId, status: "completed" } }),
  ]);
  const totalPages = Math.max(1, Math.ceil(consultationCount / PAGE_SIZE));

  const columns: TableColumn<(typeof consultations)[number]>[] = [
    {
      key: "date",
      header: "Date",
      cellClassName: "tabular-nums text-ink-soft",
      render: (c) =>
        c.completedAt
          ? new Date(c.completedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
          : "—",
    },
    {
      key: "patient",
      header: "Patient",
      cellClassName: "font-medium text-ink",
      render: (c) => c.appointment.patientName,
    },
    {
      key: "diagnosis",
      header: "Diagnosis",
      hideBelow: "md",
      cellClassName: "max-w-[220px] truncate text-ink-soft",
      render: (c) => c.assessment || "—",
    },
    {
      key: "prescription",
      header: "Prescription",
      cellClassName: "tabular-nums text-ink-soft",
      render: (c) => `${prescriptionCount(c.prescription)} item(s)`,
    },
    {
      key: "notes",
      header: "Notes",
      hideBelow: "lg",
      cellClassName: "max-w-[240px] truncate text-ink-soft",
      render: (c) => c.consultationSummary || "—",
    },
  ];

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Consultation History</h1>
        <p className="text-[13.5px] text-ink-muted">
          {consultationCount} consultation(s) · Past consultations, notes, and prescriptions.
        </p>
      </div>

      <div className="card overflow-hidden">
        <Table
          columns={columns}
          rows={consultations}
          rowKey={(c) => c.id}
          emptyMessage="No completed consultations yet."
          emptyIcon={History}
          bare
        />
        <Pager page={page} totalPages={totalPages} basePath="/dashboard/consultations" />
      </div>
    </div>
  );
}
