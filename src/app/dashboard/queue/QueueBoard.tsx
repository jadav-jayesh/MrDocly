"use client";

import { useTransition } from "react";
import Link from "next/link";
import { PhoneCall, ArrowUpToLine, ArrowDownToLine } from "lucide-react";
import type { Appointment } from "@prisma/client";
import {
  callNextPatientAction,
  presentPatientAction,
  skipPatientAction,
} from "@/lib/actions/appointments";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";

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
      await presentPatientAction(id);
    });
  };

  const onSkip = (id: string) => {
    startTransition(async () => {
      await skipPatientAction(id);
    });
  };

  const progress = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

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
            <p className="text-[13.5px] text-ink-muted">
              Nobody is in consultation right now — call the next patient when you&apos;re ready.
            </p>
          )}
        </CardContent>
      </Card>

      <div className="card overflow-hidden">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-[15px] font-semibold text-ink">Next Patients</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-surface-sunken/60 text-[11px] uppercase tracking-wide text-ink-muted">
                <th scope="col" className="px-5 py-2.5 font-semibold">#</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Patient</th>
                <th scope="col" className="hidden px-3 py-2.5 font-semibold sm:table-cell">Waiting Since</th>
                <th scope="col" className="px-5 py-2.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {next.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-10 text-center text-[13.5px] text-ink-muted">
                    Nobody else is waiting.
                  </td>
                </tr>
              ) : (
                next.map((appt, i) => (
                  <tr key={appt.id} className="border-t border-border text-[13.5px]">
                    <td className="px-5 py-3 tabular-nums text-ink-muted">{i + 1}</td>
                    <td className="px-3 py-3 font-medium text-ink">{appt.patientName}</td>
                    <td className="hidden px-3 py-3 tabular-nums text-ink-soft sm:table-cell">
                      {new Date(appt.scheduledFor).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
                    </td>
                    <td className="px-5 py-3">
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
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
