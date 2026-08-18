import { History } from "lucide-react";
import { db } from "@/lib/db";
import { Pager } from "@/components/ui/Pager";
import { Table, type TableColumn } from "@/components/ui/Table";

export const CONSULTATIONS_PAGE_SIZE = 25;

function prescriptionCount(raw: string): number {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

/**
 * Completed consultations — the notes side of the same visits the
 * appointments table lists. Was its own page and its own nav entry
 * (/dashboard/consultations, which now redirects here); it is a view of the
 * appointments destination instead, because "did I write this visit up?" is a
 * question about a booking, not about a separate kind of record.
 */
export async function ConsultationsPanel({ doctorId, page }: { doctorId: string; page: number }) {
  const [consultations, consultationCount] = await Promise.all([
    db.consultation.findMany({
      where: { doctorId, status: "completed" },
      include: { appointment: true },
      orderBy: { completedAt: "desc" },
      skip: (page - 1) * CONSULTATIONS_PAGE_SIZE,
      take: CONSULTATIONS_PAGE_SIZE,
    }),
    db.consultation.count({ where: { doctorId, status: "completed" } }),
  ]);
  const totalPages = Math.max(1, Math.ceil(consultationCount / CONSULTATIONS_PAGE_SIZE));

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
    <>
      <Table
        columns={columns}
        rows={consultations}
        rowKey={(c) => c.id}
        emptyMessage="No completed consultations yet."
        emptyIcon={History}
        bare
      />
      <Pager
        page={page}
        totalPages={totalPages}
        basePath="/dashboard/patients"
        searchParams={{ type: "consultations" }}
      />
    </>
  );
}

/** The count shown next to the tabs, so the header reads the same for both views. */
export async function countCompletedConsultations(doctorId: string) {
  return db.consultation.count({ where: { doctorId, status: "completed" } });
}
