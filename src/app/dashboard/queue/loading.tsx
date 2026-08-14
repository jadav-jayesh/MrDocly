import { Skeleton, TableSkeleton } from "@/components/ui/Skeleton";
import { Card, CardContent } from "@/components/ui/Card";

export default function Loading() {
  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Current Queue</h1>
        <Skeleton className="mt-1.5 h-4 w-40" />
      </div>

      <div className="space-y-5">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-24" />
          </div>
          <Skeleton className="mt-2.5 h-2 w-full rounded-full" />
        </Card>

        <Card>
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-9 w-40" />
          </div>
          <CardContent>
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3.5 w-56" />
              </div>
              <Skeleton className="h-9 w-40" />
            </div>
          </CardContent>
        </Card>

        <TableSkeleton cols={4} />
      </div>
    </div>
  );
}
