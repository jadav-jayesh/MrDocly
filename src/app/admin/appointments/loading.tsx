import { TableSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Appointments</h1>
        <p className="text-[13.5px] text-ink-muted">
          Cross-doctor view. Read-only — doctors manage their own queue and cancellations from the
          doctor panel.
        </p>
      </div>
      <TableSkeleton cols={4} toolbarFields={2} />
    </div>
  );
}
