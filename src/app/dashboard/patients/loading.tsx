import { TableSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Appointments</h1>
        <p className="text-[13.5px] text-ink-muted">
          Everyone booked on WhatsApp plus anyone who walked in — today, upcoming, or past. Start a
          consultation, cancel, or open a patient&apos;s full history.
        </p>
      </div>
      <TableSkeleton cols={7} toolbarFields={4} />
    </div>
  );
}
