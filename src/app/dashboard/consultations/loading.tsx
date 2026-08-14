import { TableSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Consultation History</h1>
        <p className="text-[13.5px] text-ink-muted">Past consultations, notes, and prescriptions.</p>
      </div>
      <TableSkeleton cols={5} />
    </div>
  );
}
