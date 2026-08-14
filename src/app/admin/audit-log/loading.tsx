import { TableSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Audit log</h1>
        <p className="text-[13.5px] text-ink-muted">
          Every state-changing action across the doctor panel and this console.
        </p>
      </div>
      <TableSkeleton cols={4} />
    </div>
  );
}
