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
    <div className="flex items-center gap-2.5">
      <Button size="sm" disabled={isPending} onClick={onVerify}>
        <CheckCircle2 className="size-3.5" aria-hidden />
        Verify
      </Button>
      <RejectDoctorDialog doctorId={doctorId} doctorName={doctorName} />
    </div>
  );
}
