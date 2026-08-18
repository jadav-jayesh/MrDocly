import type { Metadata } from "next";
import { requireDoctor } from "@/lib/auth/guards";
import { getQueue } from "@/lib/data/queue";
import { WalkInDialog } from "@/components/dashboard/WalkInDialog";
import { QueueBoard } from "./QueueBoard";

export const metadata: Metadata = { title: "Current Queue — MrDocly" };
export const dynamic = "force-dynamic";

export default async function QueuePage() {
  const user = await requireDoctor();
  const queue = await getQueue(user.doctorId);

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-semibold text-[1.375rem] text-ink">Current Queue</h1>
          <p className="text-[13.5px] text-ink-muted">{queue.next.length} patient(s) waiting.</p>
        </div>
        {/* The queue is where a walk-in is actually dealt with — they are
            standing there — so the control to register one lives here as
            well as on the appointments list. */}
        <WalkInDialog />
      </div>
      <QueueBoard {...queue} />
    </div>
  );
}
