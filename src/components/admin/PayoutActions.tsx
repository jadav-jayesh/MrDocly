"use client";

import { useState, useTransition } from "react";
import { HandCoins, ShieldCheck, ShieldX, Check, X } from "lucide-react";
import {
  createPayoutAction,
  markPayoutFailedAction,
  markPayoutPaidAction,
  reviewPayoutAccountAction,
} from "@/lib/actions/payouts";
import { formatPaise } from "@/lib/payouts";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogTrigger, DialogContent } from "@/components/ui/Dialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input, FieldLabel, FieldError } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";

/**
 * Starts a payout for one doctor. Both gates are re-checked server-side —
 * this only decides whether the button is worth offering.
 */
export function CreatePayoutButton({
  doctorId,
  name,
  payablePaise,
  disabledReason,
}: {
  doctorId: string;
  name: string;
  payablePaise: number;
  disabledReason: string | null;
}) {
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  if (disabledReason) {
    return (
      <Button size="sm" variant="secondary" disabled title={disabledReason}>
        <HandCoins className="size-3.5" aria-hidden />
        Create payout
      </Button>
    );
  }

  return (
    <ConfirmDialog
      trigger={
        <Button size="sm" disabled={isPending}>
          <HandCoins className="size-3.5" aria-hidden />
          Create payout
        </Button>
      }
      title={`Pay ${name} ${formatPaise(payablePaise)}?`}
      description="This locks everything currently payable into a draft payout, so the amount can't move while you transfer it. You then send the money yourself and record the reference."
      confirmLabel="Create payout"
      onConfirm={() =>
        new Promise<void>((resolve) => {
          startTransition(async () => {
            const result = await createPayoutAction(doctorId);
            push(
              result.success
                ? { title: `Payout drafted for ${name}`, variant: "success" }
                : { title: "Couldn't create payout", description: result.error, variant: "error" },
            );
            resolve();
          });
        })
      }
    />
  );
}

/**
 * Approving ONE of a doctor's destinations — they may hold a bank account and
 * a UPI ID at once, verified separately, so this is keyed on the account
 * rather than the doctor. No payout can be created until the destination the
 * doctor has actually pointed payouts at is verified.
 */
export function VerifyAccountButtons({
  accountId,
  name,
  method,
}: {
  accountId: string;
  name: string;
  method: string;
}) {
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();
  const label = method === "upi" ? "UPI ID" : "Bank account";

  const review = (approve: boolean) =>
    startTransition(async () => {
      const result = await reviewPayoutAccountAction(accountId, approve);
      push(
        result.success
          ? {
              title: approve ? `${label} verified for ${name}` : `${label} rejected for ${name}`,
              variant: "success",
            }
          : { title: "Couldn't update", description: result.error, variant: "error" },
      );
    });

  return (
    <div className="flex items-center gap-1.5">
      <Button size="sm" variant="secondary" disabled={isPending} onClick={() => review(true)}>
        <ShieldCheck className="size-3.5" aria-hidden />
        Verify {method === "upi" ? "UPI" : "bank"}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        className="size-9 px-0 text-ink-muted hover:bg-danger-soft hover:text-danger"
        disabled={isPending}
        onClick={() => review(false)}
        aria-label={`Reject ${label.toLowerCase()} for ${name}`}
        title={`Reject ${label.toLowerCase()}`}
      >
        <ShieldX className="size-4" aria-hidden />
      </Button>
    </div>
  );
}

/**
 * Records the transfer. The reference is mandatory: nothing in this app can
 * see the bank, so that string is the only evidence the money moved.
 */
export function SettlePayoutButtons({
  payoutId,
  name,
  netPaise,
}: {
  payoutId: string;
  name: string;
  netPaise: number;
}) {
  const [open, setOpen] = useState<"paid" | "failed" | null>(null);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const close = () => {
    setOpen(null);
    setValue("");
    setError(null);
  };

  const submit = () => {
    setError(null);
    startTransition(async () => {
      const result =
        open === "paid"
          ? await markPayoutPaidAction({ payoutId, reference: value })
          : await markPayoutFailedAction({ payoutId, reason: value });

      if (result.success) {
        push({
          title: open === "paid" ? `Recorded ${formatPaise(netPaise)} paid to ${name}` : "Payout marked failed",
          description: open === "paid" ? undefined : "Its entries are payable again and will be picked up by the next run.",
          variant: "success",
        });
        close();
      } else {
        setError(result.fieldErrors?.reference ?? result.fieldErrors?.reason ?? result.error);
      }
    });
  };

  return (
    <Dialog open={open !== null} onOpenChange={(next) => (next ? null : close())}>
      <div className="flex items-center justify-end gap-1.5">
        <DialogTrigger asChild>
          <Button size="sm" onClick={() => setOpen("paid")}>
            <Check className="size-3.5" aria-hidden />
            Mark paid
          </Button>
        </DialogTrigger>
        <DialogTrigger asChild>
          <Button
            size="sm"
            variant="ghost"
            className="size-9 px-0 text-ink-muted hover:bg-danger-soft hover:text-danger"
            onClick={() => setOpen("failed")}
            aria-label="Mark payout failed"
            title="Mark failed"
          >
            <X className="size-4" aria-hidden />
          </Button>
        </DialogTrigger>
      </div>

      <DialogContent
        title={open === "failed" ? "Mark payout failed" : `Record ${formatPaise(netPaise)} paid to ${name}`}
        description={
          open === "failed"
            ? "The entries in this payout go back to payable, so the balance returns to exactly what it was and the next run picks them up."
            : "Paste the UTR or transaction reference from your bank. It's the only proof this app will ever have that the money left."
        }
      >
        <div>
          <FieldLabel htmlFor="settle-value" required>{open === "failed" ? "What went wrong" : "Reference / UTR"}</FieldLabel>
          <Input
            id="settle-value"
            autoComplete="off"
            placeholder={open === "failed" ? "Bank rejected — account name mismatch" : "UTR327841902"}
            value={value}
            aria-invalid={!!error}
            onChange={(e) => setValue(e.target.value)}
          />
          <FieldError>{error ?? undefined}</FieldError>
        </div>
        <div className="mt-5 flex justify-end gap-2.5">
          <Button variant="secondary" onClick={close} disabled={isPending}>
            Cancel
          </Button>
          <Button variant={open === "failed" ? "danger" : "primary"} onClick={submit} disabled={isPending}>
            {isPending ? "Saving…" : open === "failed" ? "Mark failed" : "Mark paid"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
