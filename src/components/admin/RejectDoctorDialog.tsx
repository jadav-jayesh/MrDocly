"use client";

import { useState, useTransition } from "react";
import { XCircle } from "lucide-react";
import { Dialog, DialogTrigger, DialogContent } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Textarea, FieldLabel, FieldError } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { rejectDoctorAction } from "@/lib/actions/doctors";

const MIN_REASON_LENGTH = 10;

export function RejectDoctorDialog({ doctorId, doctorName }: { doctorId: string; doctorName: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const tooShort = reason.trim().length > 0 && reason.trim().length < MIN_REASON_LENGTH;

  const onConfirm = () => {
    setError(null);
    startTransition(async () => {
      const result = await rejectDoctorAction({ doctorId, reason });
      if (result.success) {
        push({ title: `Rejected ${doctorName}`, variant: "success" });
        setOpen(false);
        setReason("");
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setReason("");
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant="danger"
          className="size-9 px-0 sm:size-auto sm:px-4"
          aria-label={`Reject ${doctorName}`}
          title="Reject"
        >
          <XCircle className="size-4 sm:size-3.5" aria-hidden />
          <span className="hidden sm:inline">Reject</span>
        </Button>
      </DialogTrigger>
      <DialogContent
        title={`Reject ${doctorName}?`}
        description="This reason is shown to the doctor verbatim — be specific about what's missing or wrong so they can fix it and reapply."
      >
        <div>
          <FieldLabel htmlFor="reject-reason" required>Rejection reason</FieldLabel>
          <Textarea
            id="reject-reason"
            rows={4}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            aria-invalid={tooShort || !!error}
            placeholder="e.g. Registration number couldn't be verified against the state medical council database."
          />
          {tooShort ? (
            <FieldError>{`${MIN_REASON_LENGTH - reason.trim().length} more characters needed.`}</FieldError>
          ) : null}
          <FieldError>{error ?? undefined}</FieldError>
        </div>
        <div className="mt-5 flex justify-end gap-2.5">
          <Button variant="secondary" onClick={() => setOpen(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={onConfirm}
            disabled={isPending || reason.trim().length < MIN_REASON_LENGTH}
          >
            {isPending ? "Rejecting…" : "Confirm rejection"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
