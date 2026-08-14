import { TableSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Doctor Management</h1>
        <p className="text-[13.5px] text-ink-muted">
          Every login identity on the platform. Verify or reject a doctor&apos;s application and
          activate or deactivate any account — deactivating ends every session they currently
          hold, immediately.
        </p>
      </div>
      <TableSkeleton cols={6} toolbarFields={2} />
    </div>
  );
}
