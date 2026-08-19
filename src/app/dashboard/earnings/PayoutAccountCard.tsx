"use client";

import { useState, useTransition } from "react";
import { Landmark, ShieldCheck, AlertTriangle, Check, CircleCheck, ShieldX } from "lucide-react";
import { payoutAccountSchema, describePayoutAccount, type PayoutAccountInput } from "@/lib/validation/payouts";
import { savePayoutAccountAction, setPrimaryPayoutAccountAction, lookupIfscAction } from "@/lib/actions/payouts";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, FieldLabel, FieldError } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";

type Account = {
  id: string;
  method: string;
  accountHolderName: string;
  accountNumber: string | null;
  ifsc: string | null;
  upiVpa: string | null;
  isPrimary: boolean;
  status: string;
  rejectionReason: string | null;
};

const EMPTY = { accountHolderName: "", accountNumber: "", confirmAccountNumber: "", ifsc: "", upiVpa: "" };

/**
 * Where the doctor's payouts are sent. A doctor can keep a bank account AND a
 * UPI ID on file; one of them is marked as the destination the next transfer
 * uses, and each is verified by an admin separately.
 *
 * Not react-hook-form, unlike the other forms in this app: the validity rules
 * are conditional on the chosen method (bank wants an account + IFSC, UPI
 * wants a VPA), which is exactly the case where a resolver bound to one
 * static shape fights you. The zod schema is shared with the action either
 * way, so the server still validates the same rules.
 */
export function PayoutAccountCard({ accounts }: { accounts: Account[] }) {
  const bank = accounts.find((a) => a.method === "bank") ?? null;
  const upi = accounts.find((a) => a.method === "upi") ?? null;

  const [method, setMethod] = useState<"bank" | "upi">(
    // Opens on whichever destination is live, so the common visit — "check
    // where my money goes" — needs no clicks.
    upi?.isPrimary && !bank?.isPrimary ? "upi" : "bank",
  );
  const editing = method === "bank" ? bank : upi;

  const [values, setValues] = useState({
    bank: bank
      ? {
          ...EMPTY,
          accountHolderName: bank.accountHolderName,
          accountNumber: bank.accountNumber ?? "",
          // Prefilled from what's saved: the confirm field guards against
          // mistyping a NEW number, and making a doctor re-key an account
          // they already stored just to edit their IFSC is friction with no
          // safety behind it.
          confirmAccountNumber: bank.accountNumber ?? "",
          ifsc: bank.ifsc ?? "",
        }
      : EMPTY,
    upi: upi ? { ...EMPTY, accountHolderName: upi.accountHolderName, upiVpa: upi.upiVpa ?? "" } : EMPTY,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();
  /**
   * Four states, not a nullable branch: "we haven't looked" and "we looked and
   * found nothing" are different answers, and collapsing them into null meant
   * a wrong IFSC rendered exactly like an empty field — silence, which reads
   * as approval.
   */
  const [lookup, setLookup] = useState<
    | { state: "idle" }
    | { state: "resolving" }
    | { state: "found"; branch: { bank: string; branch: string; city: string } }
    | { state: "unresolved" }
  >({ state: "idle" });
  const { push } = useToast();

  /**
   * On blur rather than on every keystroke: an IFSC is 11 characters and only
   * the complete one resolves, so per-keystroke lookups would be ten wasted
   * round-trips to a free third-party service for every one useful answer.
   */
  const resolveIfsc = () => {
    const ifsc = current.ifsc.trim().toUpperCase();
    // A half-typed IFSC is not a wrong one. Staying quiet here leaves the
    // field's own "Enter a valid IFSC" error to speak on save.
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
      setLookup({ state: "idle" });
      return;
    }
    setLookup({ state: "resolving" });
    lookupIfscAction(ifsc).then((branch) =>
      setLookup(branch ? { state: "found", branch } : { state: "unresolved" }),
    );
  };

  const current = values[method];
  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((all) => ({ ...all, [method]: { ...all[method], [key]: e.target.value } }));
    // An error describes the value that was submitted, not the one being typed
    // now. Without this it survives until the next save, so a field could show
    // a stale red error and a fresh green branch hint at the same time.
    setErrors((all) => (all[key] ? { ...all, [key]: "" } : all));
  };

  const switchTo = (next: "bank" | "upi") => {
    setMethod(next);
    setErrors({});
  };

  const onSave = () => {
    const input: PayoutAccountInput = { method, ...current };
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
        push({
          title: method === "bank" ? "Bank account saved" : "UPI ID saved",
          description: "An admin will verify it before the next payout.",
          variant: "success",
        });
      } else {
        setErrors(result.fieldErrors ?? {});
        if (!result.fieldErrors) push({ title: "Couldn't save", description: result.error, variant: "error" });
      }
    });
  };

  const onSetPrimary = (accountId: string) => {
    startTransition(async () => {
      const result = await setPrimaryPayoutAccountAction(accountId);
      if (result.success) push({ title: "Payout destination updated", variant: "success" });
      else push({ title: "Couldn't switch destination", description: result.error, variant: "error" });
    });
  };

  const primary = accounts.find((a) => a.isPrimary) ?? null;

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex items-start gap-3">
          <span className="icon-plate icon-plate-brand size-9 shrink-0">
            <Landmark className="size-[18px]" aria-hidden strokeWidth={2} />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold text-ink">Payout accounts</h2>
            <p className="mt-0.5 text-[13px] text-ink-muted">
              {primary
                ? `Earnings are transferred to your ${primary.method === "bank" ? "bank account" : "UPI ID"}.`
                : "Add a bank account or a UPI ID to receive your earnings."}
            </p>
          </div>
        </div>
        {editing ? <StatusBadge status={editing.status} /> : null}
      </div>

      {/* Both destinations at a glance, and the switch between them. Shown
          only once there are two: with one account the primary flag is not a
          choice anyone has to make. */}
      {accounts.length > 1 ? (
        <div className="grid gap-2.5 border-b border-border px-5 py-4 sm:grid-cols-2">
          {accounts.map((account) => (
            <div
              key={account.id}
              className={cn(
                "rounded-xl border p-3",
                account.isPrimary ? "border-brand bg-brand-soft/40" : "border-border",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-semibold text-ink">
                  {account.method === "bank" ? "Bank account" : "UPI"}
                </p>
                <StatusBadge status={account.status} />
              </div>
              <p className="mt-1 text-[12.5px] text-ink-muted">{describePayoutAccount(account)}</p>
              {account.isPrimary ? (
                <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-semibold text-brand">
                  <Check className="size-3.5" aria-hidden />
                  Payouts go here
                </p>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-2"
                  disabled={isPending}
                  onClick={() => onSetPrimary(account.id)}
                >
                  Send payouts here
                </Button>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {editing?.status === "unverified" ? (
        <div className="flex gap-2.5 border-b border-border bg-warning-soft/50 px-5 py-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <p className="text-[12.5px] text-ink-soft">
            Waiting on admin verification. Your earnings keep accruing — they just can&apos;t be transferred until
            this account is approved.
          </p>
        </div>
      ) : null}
      {/* Previously there was no branch for "rejected" at all: the account
          silently showed neither the waiting notice nor the verified one, and
          the doctor had no way to learn that anything was wrong, let alone
          what. */}
      {editing?.status === "rejected" ? (
        <div className="flex gap-2.5 border-b border-border bg-danger-soft/50 px-5 py-3">
          <ShieldX className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
          <div>
            <p className="text-[12.5px] font-semibold text-danger">This account was rejected.</p>
            <p className="mt-0.5 text-[12.5px] text-ink-soft">
              {editing.rejectionReason ?? "No reason was recorded — ask your admin what to change."}
            </p>
          </div>
        </div>
      ) : null}
      {editing?.status === "verified" ? (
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
              onClick={() => switchTo(option)}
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
              value={current.accountHolderName}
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
                  value={current.accountNumber}
                  onChange={set("accountNumber")}
                  aria-invalid={!!errors.accountNumber}
                />
                <FieldError>{errors.accountNumber}</FieldError>
              </div>
              <div>
                <FieldLabel htmlFor="confirmAccountNumber" required>Confirm account number</FieldLabel>
                <Input
                  id="confirmAccountNumber"
                  inputMode="numeric"
                  autoComplete="off"
                  // Pasting the first field into the second proves nothing —
                  // it copies the typo along with everything else.
                  onPaste={(event) => event.preventDefault()}
                  value={current.confirmAccountNumber}
                  onChange={set("confirmAccountNumber")}
                  aria-invalid={!!errors.confirmAccountNumber}
                />
                <FieldError>{errors.confirmAccountNumber}</FieldError>
              </div>
              <div>
                <FieldLabel htmlFor="ifsc" required>IFSC</FieldLabel>
                <Input
                  id="ifsc"
                  placeholder="HDFC0001234"
                  // An IFSC is exactly 11 characters, so a 12th is never a
                  // value worth accepting and then complaining about.
                  maxLength={11}
                  className="uppercase"
                  value={current.ifsc}
                  onChange={(event) => {
                    // A resolved branch belongs to the code that was typed.
                    // Leaving it on screen while the code changes underneath
                    // shows the doctor a branch for an IFSC they no longer have.
                    setLookup({ state: "idle" });
                    set("ifsc")(event);
                  }}
                  onBlur={resolveIfsc}
                  aria-invalid={!!errors.ifsc}
                />
                <FieldError>{errors.ifsc}</FieldError>
                {/* Resolved server-side (the CSP blocks a browser call to the
                    IFSC directory). Shown to the doctor BEFORE they save,
                    because they are the only person who knows whether
                    "HDFC Bank, Andheri West" is their branch. */}
                {lookup.state === "found" ? (
                  <p className="mt-1.5 flex items-start gap-1.5 text-[12.5px] text-success">
                    <CircleCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    <span>
                      {lookup.branch.bank}
                      {lookup.branch.branch ? ` · ${lookup.branch.branch}` : ""}
                      {lookup.branch.city ? `, ${lookup.branch.city}` : ""}
                    </span>
                  </p>
                ) : lookup.state === "resolving" ? (
                  <p className="mt-1.5 text-[12.5px] text-ink-muted">Looking up the branch…</p>
                ) : lookup.state === "unresolved" ? (
                  /* Warning, not an error, and it does not block saving. The
                     lookup returns nothing both when the code is absent from
                     the directory AND when the directory is unreachable, and
                     those are indistinguishable from here — so the wording
                     must not accuse a correct IFSC of being wrong. */
                  <p className="mt-1.5 flex items-start gap-1.5 text-[12.5px] text-warning">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    <span>
                      Couldn&apos;t find this code in the bank directory. Check it against your passbook or
                      cheque — you can still save it.
                    </span>
                  </p>
                ) : null}
              </div>
            </>
          ) : (
            <div className="sm:col-span-2">
              <FieldLabel htmlFor="upiVpa" required>UPI ID</FieldLabel>
              <Input
                id="upiVpa"
                placeholder="name@okhdfcbank"
                value={current.upiVpa}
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
          {isPending
            ? "Saving…"
            : editing
              ? method === "bank"
                ? "Update bank account"
                : "Update UPI ID"
              : method === "bank"
                ? "Save bank account"
                : "Save UPI ID"}
        </Button>
      </div>
    </Card>
  );
}
