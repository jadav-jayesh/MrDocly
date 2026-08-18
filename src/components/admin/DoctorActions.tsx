"use client";

import { useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { verifyDoctorAction } from "@/lib/actions/doctors";
import { RejectDoctorDialog } from "@/components/admin/RejectDoctorDialog";

export function DoctorActions({ doctorId, doctorName }: { doctorId: string; doctorName: string }) {
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const onVerify = () => {
    if (!confirm(`Verify ${doctorName}? They'll be able to accept appointments immediately.`)) return;
    startTransition(async () => {
      const result = await verifyDoctorAction(doctorId);
      if (result.success) push({ title: `Verified ${doctorName}`, variant: "success" });
      else push({ title: "Couldn't verify", description: result.error, variant: "error" });
    });
  };

  return (
    // Labels drop away on phones. These two set the width of the Actions
    // column for every row in the table — one pending doctor was enough to
    // push the whole column off a 390px screen — and every other control in
    // that column is already icon-only there.
    <div className="flex items-center gap-1.5 sm:gap-2.5">
      <Button
        size="sm"
        className="size-9 px-0 sm:size-auto sm:px-4"
        disabled={isPending}
        onClick={onVerify}
        aria-label={`Verify ${doctorName}`}
        title="Verify"
      >
        <CheckCircle2 className="size-4 sm:size-3.5" aria-hidden />
        <span className="hidden sm:inline">Verify</span>
      </Button>
      <RejectDoctorDialog doctorId={doctorId} doctorName={doctorName} />
    </div>
  );
}
