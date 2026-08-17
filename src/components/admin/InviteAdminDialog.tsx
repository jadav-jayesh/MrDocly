"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus, Copy, Check } from "lucide-react";
import { inviteAdminSchema, type InviteAdminInput } from "@/lib/validation/users";
import { inviteAdminAction } from "@/lib/actions/users";
import { Dialog, DialogTrigger, DialogContent } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Input, FieldLabel, FieldError } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";

/**
 * Adds a second admin. Two-stage, same shape as ResetPasswordDialog: fill
 * the form, then a one-time reveal of the generated temp password that the
 * inviting admin passes on out-of-band. The plaintext is never stored and
 * never shown again, so the dialog deliberately doesn't let the reveal
 * stage be dismissed by anything except an explicit "Done".
 */
export function InviteAdminDialog() {
  const [open, setOpen] = useState(false);
  const [invited, setInvited] = useState<{ name: string; tempPassword: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<InviteAdminInput>({ resolver: zodResolver(inviteAdminSchema) });

  const onSubmit = handleSubmit((data) => {
    startTransition(async () => {
      const result = await inviteAdminAction(data);
      if (result.success) {
        setInvited({ name: data.name, tempPassword: result.tempPassword });
        reset();
      } else if (result.fieldErrors) {
        for (const [field, message] of Object.entries(result.fieldErrors)) {
          setError(field as keyof InviteAdminInput, { message });
        }
      } else {
        push({ title: "Couldn't create admin", description: result.error, variant: "error" });
      }
    });
  });

  const onCopy = () => {
    if (!invited) return;
    navigator.clipboard.writeText(invited.tempPassword).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const close = () => {
    setOpen(false);
    setInvited(null);
    setCopied(false);
    reset();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setOpen(true);
        else close();
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="secondary">
          <UserPlus className="size-3.5" aria-hidden />
          Invite admin
        </Button>
      </DialogTrigger>

      {invited ? (
        <DialogContent
          title="Admin account created"
          description={`Share this password with ${invited.name} yourself — it won't be shown again. They should change it after their first sign-in.`}
        >
          <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-sunken px-4 py-3">
            <code className="flex-1 select-all font-mono text-[14px] tracking-wide text-ink">
              {invited.tempPassword}
            </code>
            <Button type="button" size="sm" variant="secondary" onClick={onCopy}>
              {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <div className="mt-5 flex justify-end">
            <Button onClick={close}>Done</Button>
          </div>
        </DialogContent>
      ) : (
        <DialogContent
          title="Invite an admin"
          description="Creates a full admin account with a generated temp password. Admins can verify doctors, reset passwords, and change platform settings."
        >
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <FieldLabel htmlFor="invite-name" required>Full name</FieldLabel>
              <Input id="invite-name" autoComplete="off" {...register("name")} />
              <FieldError>{errors.name?.message}</FieldError>
            </div>
            <div>
              <FieldLabel htmlFor="invite-email" required>Email</FieldLabel>
              <Input id="invite-email" type="email" autoComplete="off" {...register("email")} />
              <FieldError>{errors.email?.message}</FieldError>
            </div>
            <div className="flex justify-end gap-2.5 pt-1">
              <Button type="button" variant="secondary" onClick={close} disabled={isPending}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Creating…" : "Create admin"}
              </Button>
            </div>
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
