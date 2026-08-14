import { TableSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Today&apos;s Patients</h1>
        <p className="text-[13.5px] text-ink-muted">
          Every patient who booked you on WhatsApp — start their consultation, cancel, or mark a
          visit complete.
        </p>
      </div>
      <TableSkeleton cols={7} />
    </div>
  );
}
