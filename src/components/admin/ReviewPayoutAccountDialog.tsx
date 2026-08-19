"use client";

import { useState, useTransition } from "react";
import { ShieldCheck, ShieldX, CircleCheck, CircleAlert, CircleX, CircleHelp, Loader2 } from "lucide-react";
import { Dialog, DialogTrigger, DialogContent } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Textarea, FieldLabel, FieldError } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { reviewPayoutAccountAction, lookupIfscAction } from "@/lib/actions/payouts";
import { buildVerificationSignals, type VerificationSignal } from "@/lib/payout-verification";
import { maskAccountNumber } from "@/lib/validation/payouts";

/**
 * Approving a payout destination, as a decision rather than a click.
 *
 * The two bare Verify/Reject buttons this replaces asked an admin to bless a
 * destination while showing them `•••• 1234 · HDFC0001234` — nothing they
 * could actually check. This shows the checks that CAN be made: does the IFSC
 * resolve to a real branch, and does the name on the account resemble the name
 * the doctor registered under.
 *
 * It is careful not to overclaim. The last row always reads "not verifiable
 * in-app" — none of this proves the doctor owns the account, and an admin who
 * believes it does is worse off than one who knows they must confirm directly.
 */

const SIGNAL_ICONS = {
  pass: CircleCheck,
  warn: CircleAlert,
  fail: CircleX,
  unknown: CircleHelp,
} as const;

const SIGNAL_STYLES = {
  pass: "text-success",
  warn: "text-warning",
  fail: "text-danger",
  unknown: "text-ink-faint",
} as const;

function SignalRow({ signal }: { signal: VerificationSignal }) {
  const Icon = SIGNAL_ICONS[signal.state];
  return (
    <li className="flex gap-2.5">
      <Icon className={`mt-0.5 size-4 shrink-0 ${SIGNAL_STYLES[signal.state]}`} aria-hidden />
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-ink">{signal.label}</p>
        <p className="text-[12.5px] leading-relaxed text-ink-muted">{signal.detail}</p>
      </div>
    </li>
  );
}

export function ReviewPayoutAccountDialog({
  accountId,
  doctorName,
  method,
  accountHolderName,
  accountNumber,
  ifsc,
  upiVpa,
}: {
  accountId: string;
  /** The doctor's registered name — what the account holder is compared against. */
  doctorName: string;
  method: string;
  accountHolderName: string;
  accountNumber: string | null;
  ifsc: string | null;
  upiVpa: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [bank, setBank] = useState<{ bank: string; branch: string; city: string } | null>(null);
  const [looking, setLooking] = useState(false);
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const label = method === "upi" ? "UPI ID" : "bank account";

  /**
   * Resolved when the dialog opens rather than on render: this is a network
   * call to a third party, and the payouts page lists every doctor awaiting
   * review — resolving all of them on page load would fire a burst of lookups
   * for accounts nobody is about to approve.
   */
  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next && method === "bank" && ifsc && !bank && !looking) {
      setLooking(true);
      lookupIfscAction(ifsc)
        .then(setBank)
        .finally(() => setLooking(false));
    }
  };

  const signals = buildVerificationSignals({
    method,
    accountHolderName,
    registeredName: doctorName,
    ifsc,
    bank,
  });

  const review = (approve: boolean) => {
    setReasonError(null);
    startTransition(async () => {
      const result = await reviewPayoutAccountAction({ accountId, approve, reason });
      if (result.success) {
        push({
          title: approve ? `${label} verified for ${doctorName}` : `${label} rejected for ${doctorName}`,
          variant: "success",
        });
        setOpen(false);
        setReason("");
        return;
      }
      if (result.fieldErrors?.reason) {
        setReasonError(result.fieldErrors.reason);
        return;
      }
      push({ title: "Couldn't update", description: result.error, variant: "error" });
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm" variant="secondary">
          <ShieldCheck className="size-3.5" aria-hidden />
          Review {method === "upi" ? "UPI" : "bank"}
        </Button>
      </DialogTrigger>
      <DialogContent
        title={`Review ${label}`}
        description={`Where ${doctorName}'s payouts will be sent.`}
      >
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-3 rounded-xl bg-surface-sunken p-3.5">
            <div className="col-span-2">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Account holder</dt>
              <dd className="mt-0.5 text-[13.5px] text-ink">{accountHolderName}</dd>
            </div>
            {method === "bank" ? (
              <>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Account</dt>
                  <dd className="mt-0.5 text-[13.5px] tabular-nums text-ink">{maskAccountNumber(accountNumber)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">IFSC</dt>
                  <dd className="mt-0.5 text-[13.5px] text-ink">{ifsc ?? "—"}</dd>
                </div>
              </>
            ) : (
              <div className="col-span-2">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">UPI ID</dt>
                <dd className="mt-0.5 text-[13.5px] text-ink">{upiVpa ?? "—"}</dd>
              </div>
            )}
          </dl>

          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Checks</p>
            {looking ? (
              <p className="flex items-center gap-2 text-[13px] text-ink-muted">
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
                Looking up the branch…
              </p>
            ) : (
              <ul className="space-y-2.5">
                {signals.map((signal) => (
                  <SignalRow key={signal.label} signal={signal} />
                ))}
              </ul>
            )}
          </div>

          <div>
            <FieldLabel htmlFor="review-reason">Reason (required to reject)</FieldLabel>
            <Textarea
              id="review-reason"
              rows={2}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. Name doesn't match your registration — send a cancelled cheque"
              aria-invalid={!!reasonError}
            />
            <FieldError>{reasonError ?? undefined}</FieldError>
            <p className="mt-1.5 text-[12.5px] text-ink-muted">
              Shown to the doctor. They can&apos;t fix what they can&apos;t see.
            </p>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button
              variant="ghost"
              className="text-danger hover:bg-danger-soft"
              disabled={isPending}
              onClick={() => review(false)}
            >
              <ShieldX className="size-4" aria-hidden />
              Reject
            </Button>
            <Button disabled={isPending} onClick={() => review(true)}>
              <ShieldCheck className="size-4" aria-hidden />
              Verify {method === "upi" ? "UPI" : "bank account"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
