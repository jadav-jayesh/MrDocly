"use client";

import { useState, useTransition } from "react";
import { Landmark, ShieldCheck, AlertTriangle } from "lucide-react";
import { payoutAccountSchema, type PayoutAccountInput } from "@/lib/validation/payouts";
import { savePayoutAccountAction } from "@/lib/actions/payouts";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, FieldLabel, FieldError } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";

type Account = {
  method: string;
  accountHolderName: string;
  accountNumber: string | null;
  ifsc: string | null;
  upiVpa: string | null;
  status: string;
} | null;

/**
 * Where the doctor's payouts are sent.
 *
 * Not react-hook-form, unlike the other forms in this app: the validity rules
 * are conditional on the chosen method (bank wants an account + IFSC, UPI
 * wants a VPA), which is exactly the case where a resolver bound to one
 * static shape fights you. The zod schema is shared with the action either
 * way, so the server still validates the same rules.
 */
export function PayoutAccountCard({ account }: { account: Account }) {
  const [method, setMethod] = useState<"bank" | "upi">(account?.method === "upi" ? "upi" : "bank");
  const [values, setValues] = useState({
    accountHolderName: account?.accountHolderName ?? "",
    accountNumber: account?.accountNumber ?? "",
    ifsc: account?.ifsc ?? "",
    upiVpa: account?.upiVpa ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const set = (key: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((current) => ({ ...current, [key]: e.target.value }));

  const onSave = () => {
    const input: PayoutAccountInput = { method, ...values };
    const parsed = payoutAccountSchema.safeParse(input);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string" && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});

    startTransition(async () => {
      const result = await savePayoutAccountAction(input);
      if (result.success) {
        push({ title: "Payout account saved", description: "An admin will verify it before the next payout.", variant: "success" });
      } else {
        setErrors(result.fieldErrors ?? {});
        if (!result.fieldErrors) push({ title: "Couldn't save", description: result.error, variant: "error" });
      }
    });
  };

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex items-start gap-3">
          <span className="icon-plate icon-plate-brand size-9 shrink-0">
            <Landmark className="size-[18px]" aria-hidden strokeWidth={2} />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold text-ink">Payout account</h2>
            <p className="mt-0.5 text-[13px] text-ink-muted">Where your earnings are transferred.</p>
          </div>
        </div>
        {account ? <StatusBadge status={account.status} /> : null}
      </div>

      {account?.status === "unverified" ? (
        <div className="flex gap-2.5 border-b border-border bg-warning-soft/50 px-5 py-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <p className="text-[12.5px] text-ink-soft">
            Waiting on admin verification. Your earnings keep accruing — they just can&apos;t be transferred until
            this account is approved.
          </p>
        </div>
      ) : null}
      {account?.status === "verified" ? (
        <div className="flex gap-2.5 border-b border-border bg-success-soft/40 px-5 py-3">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          <p className="text-[12.5px] text-ink-soft">
            Verified. Editing any field below sends it back for verification — an approval covers one specific
            account, not the next one.
          </p>
        </div>
      ) : null}

      <CardContent className="space-y-4">
        <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface-sunken p-1">
          {(["bank", "upi"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setMethod(option)}
              aria-pressed={method === option}
              className={cn(
                "rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors",
                method === option ? "bg-surface text-ink shadow-[var(--edge-light)]" : "text-ink-muted hover:text-ink",
              )}
            >
              {option === "bank" ? "Bank account" : "UPI"}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FieldLabel htmlFor="accountHolderName" required>Account holder name</FieldLabel>
            <Input
              id="accountHolderName"
              value={values.accountHolderName}
              onChange={set("accountHolderName")}
              aria-invalid={!!errors.accountHolderName}
            />
            <FieldError>{errors.accountHolderName}</FieldError>
            <p className="mt-1.5 text-[12px] text-ink-muted">
              Must match the name on the account, or the bank will reject the transfer.
            </p>
          </div>

          {method === "bank" ? (
            <>
              <div>
                <FieldLabel htmlFor="accountNumber" required>Account number</FieldLabel>
                <Input
                  id="accountNumber"
                  inputMode="numeric"
                  value={values.accountNumber}
                  onChange={set("accountNumber")}
                  aria-invalid={!!errors.accountNumber}
                />
                <FieldError>{errors.accountNumber}</FieldError>
              </div>
              <div>
                <FieldLabel htmlFor="ifsc" required>IFSC</FieldLabel>
                <Input
                  id="ifsc"
                  placeholder="HDFC0001234"
                  className="uppercase"
                  value={values.ifsc}
                  onChange={set("ifsc")}
                  aria-invalid={!!errors.ifsc}
                />
                <FieldError>{errors.ifsc}</FieldError>
              </div>
            </>
          ) : (
            <div className="sm:col-span-2">
              <FieldLabel htmlFor="upiVpa" required>UPI ID</FieldLabel>
              <Input
                id="upiVpa"
                placeholder="name@okhdfcbank"
                value={values.upiVpa}
                onChange={set("upiVpa")}
                aria-invalid={!!errors.upiVpa}
              />
              <FieldError>{errors.upiVpa}</FieldError>
            </div>
          )}
        </div>
      </CardContent>

      <div className="flex justify-end border-t border-border px-5 py-4">
        <Button size="sm" disabled={isPending} onClick={onSave}>
          {isPending ? "Saving…" : account ? "Update account" : "Save account"}
        </Button>
      </div>
    </Card>
  );
}
