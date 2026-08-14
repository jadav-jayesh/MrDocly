import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { getConsultations, OVERSIGHT_PAGE_SIZE } from "@/lib/data/oversight";
import { CONSULTATION_STATUS_FILTERS } from "@/lib/constants/oversight";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import { StatusFilterSelect } from "@/components/admin/StatusFilterSelect";
import { Pager } from "@/components/ui/Pager";
import { Input } from "@/components/ui/Field";
import { Table, type TableColumn } from "@/components/ui/Table";
import { ClipboardList } from "lucide-react";

type ConsultationRow = Awaited<ReturnType<typeof getConsultations>>["consultations"][number];

export const metadata: Metadata = { title: "Consultations — MrDocly Admin" };
export const dynamic = "force-dynamic";

export default async function ConsultationsOversightPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>;
}) {
  await requireAdmin();
  const { status = "all", q = "", page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const { consultations, total } = await getConsultations(status, page, q);
  const totalPages = Math.max(1, Math.ceil(total / OVERSIGHT_PAGE_SIZE));

  const columns: TableColumn<ConsultationRow>[] = [
    {
      key: "doctor",
      header: "Doctor",
      cellClassName: "font-medium text-ink",
      render: (c) => c.doctor.user.name,
    },
    {
      key: "patient",
      header: "Patient",
      cellClassName: "text-ink-soft",
      render: (c) => c.appointment.patientName,
    },
    {
      key: "assessment",
      header: "Assessment",
      hideBelow: "md",
      cellClassName: "max-w-[280px] truncate text-ink-soft",
      render: (c) => c.assessment ?? "—",
    },
    {
      key: "status",
      header: "Status",
      render: (c) => <StatusBadge status={c.status} />,
    },
  ];

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Consultations</h1>
        <p className="text-[13.5px] text-ink-muted">Cross-doctor clinical record view. Read-only.</p>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <p className="text-[13.5px] text-ink-muted">{consultations.length} consultation(s)</p>
          <div className="flex flex-wrap items-center gap-2.5">
            <form method="get" action="/admin/consultations">
              <input type="hidden" name="status" value={status} />
              <Input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Search by patient or doctor…"
                aria-label="Search consultations"
                className="w-auto"
              />
            </form>
            <StatusFilterSelect
              paramName="status"
              defaultValue="all"
              options={CONSULTATION_STATUS_FILTERS}
              label="Filter by status"
            />
          </div>
        </div>
        <Table
          columns={columns}
          rows={consultations}
          rowKey={(c) => c.id}
          emptyMessage="No consultations match this filter."
          emptyIcon={ClipboardList}
          bare
        />
        <Pager page={page} totalPages={totalPages} basePath="/admin/consultations" searchParams={{ status, q }} />
      </Card>
    </div>
  );
}
