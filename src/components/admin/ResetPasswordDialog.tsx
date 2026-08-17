"use client";

import { useState, useTransition } from "react";
import { KeyRound, Copy, Check } from "lucide-react";
import { Dialog, DialogTrigger, DialogContent } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { adminResetPasswordAction } from "@/lib/actions/users";

/**
 * The "forgot password" path until this app has real email delivery: admin
 * generates a fresh temp password here and shares it with the user
 * out-of-band (call/WhatsApp). Two-stage dialog — confirm, then a one-time
 * reveal of the plaintext password (never shown again, never stored
 * anywhere but this response).
 */
export function ResetPasswordDialog({ userId, userName }: { userId: string; userName: string }) {
  const [open, setOpen] = useState(false);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const onConfirm = () => {
    startTransition(async () => {
      const result = await adminResetPasswordAction(userId);
      if (result.success) {
        setTempPassword(result.tempPassword);
      } else {
        push({ title: "Couldn't reset password", description: result.error, variant: "error" });
      }
    });
  };

  const onCopy = () => {
    if (!tempPassword) return;
    navigator.clipboard.writeText(tempPassword).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setTempPassword(null);
          setCopied(false);
        }
      }}
    >
      <DialogTrigger asChild>
        {/* Icon-only: this sits in a table row alongside two other
            per-row controls, and three stacked text buttons per row read as
            a toolbar bolted onto every line. Name comes from the label. */}
        <Button size="sm" variant="ghost" className="size-9 px-0" aria-label="Reset password" title="Reset password">
          <KeyRound className="size-4" aria-hidden />
        </Button>
      </DialogTrigger>
      {tempPassword ? (
        <DialogContent
          title="Password reset"
          description={`Share this with ${userName} yourself — it won't be shown again, and every device they were signed in on has been signed out.`}
        >
          <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-sunken px-4 py-3">
            <code className="flex-1 select-all font-mono text-[14px] tracking-wide text-ink">{tempPassword}</code>
            <Button type="button" size="sm" variant="secondary" onClick={onCopy}>
              {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <div className="mt-5 flex justify-end">
            <Button onClick={() => setOpen(false)}>Done</Button>
          </div>
        </DialogContent>
      ) : (
        <DialogContent
          title={`Reset ${userName}'s password?`}
          description="Generates a new temp password and signs them out of every device. Use this when they're locked out or forgot their password."
        >
          <div className="flex justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button variant="danger" onClick={onConfirm} disabled={isPending}>
              {isPending ? "Resetting…" : "Reset password"}
            </Button>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
