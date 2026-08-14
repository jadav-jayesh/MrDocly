"use client";

import { useTransition } from "react";
import Link from "next/link";
import { PhoneCall, ArrowUpToLine, ArrowDownToLine, ListOrdered, Stethoscope } from "lucide-react";
import type { Appointment } from "@prisma/client";
import {
  callNextPatientAction,
  presentPatientAction,
  skipPatientAction,
} from "@/lib/actions/appointments";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { Table, type TableColumn } from "@/components/ui/Table";

export function QueueBoard({
  current,
  next,
  completedCount,
  totalCount,
}: {
  current: Appointment | null;
  next: Appointment[];
  completedCount: number;
  totalCount: number;
}) {
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const onCallNext = () => {
    startTransition(async () => {
      const result = await callNextPatientAction();
      if (!result.success) push({ title: "Couldn't call next patient", description: result.error, variant: "error" });
    });
  };

  const onPresent = (id: string) => {
    startTransition(async () => {
      const result = await presentPatientAction(id);
      if (!result.success) push({ title: "Couldn't move patient up", description: result.error, variant: "error" });
    });
  };

  const onSkip = (id: string) => {
    startTransition(async () => {
      const result = await skipPatientAction(id);
      if (!result.success) push({ title: "Couldn't skip patient", description: result.error, variant: "error" });
    });
  };

  const progress = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  const columns: TableColumn<Appointment>[] = [
    {
      key: "index",
      header: "#",
      cellClassName: "tabular-nums text-ink-muted",
      render: (appt) => next.indexOf(appt) + 1,
    },
    {
      key: "patient",
      header: "Patient",
      cellClassName: "font-medium text-ink",
      render: (appt) => appt.patientName,
    },
    {
      key: "waitingSince",
      header: "Waiting Since",
      hideBelow: "sm",
      cellClassName: "tabular-nums text-ink-soft",
      render: (appt) => new Date(appt.scheduledFor).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (appt) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button size="sm" variant="secondary" disabled={isPending} onClick={() => onPresent(appt.id)}>
            <ArrowUpToLine className="size-3.5" aria-hidden />
            Present
          </Button>
          <Button size="sm" variant="ghost" disabled={isPending} onClick={() => onSkip(appt.id)}>
            <ArrowDownToLine className="size-3.5" aria-hidden />
            Skip
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="flex items-center justify-between text-[13.5px]">
          <p className="font-medium text-ink">Queue Progress</p>
          <p className="tabular-nums text-ink-muted">
            {completedCount} / {totalCount} completed
          </p>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-surface-sunken">
          <div
            className="h-full rounded-full bg-brand transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-[15px] font-semibold text-ink">Current Patient</h2>
          <Button size="sm" disabled={isPending || !!current} onClick={onCallNext}>
            <PhoneCall className="size-3.5" aria-hidden />
            Call Next Patient
          </Button>
        </div>
        <CardContent>
          {current ? (
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[15px] font-semibold text-ink">{current.patientName}</p>
                <p className="text-[13px] text-ink-muted">
                  Token #{current.tokenNumber} · {current.chiefComplaint ?? "—"}
                </p>
              </div>
              <Link href={`/dashboard/consultation/${current.id}`}>
                <Button size="sm">Open Consultation</Button>
              </Link>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <span className="icon-plate icon-plate-brand size-11">
                <Stethoscope className="size-5" aria-hidden strokeWidth={2} />
              </span>
              <p className="text-[13.5px] text-ink-muted">
                Nobody is in consultation right now — call the next patient when you&apos;re ready.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="card overflow-hidden">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-[15px] font-semibold text-ink">Next Patients</h2>
        </div>
        <Table
          columns={columns}
          rows={next}
          rowKey={(a) => a.id}
          emptyMessage="Nobody else is waiting."
          emptyIcon={ListOrdered}
          bare
        />
      </div>
    </div>
  );
}
