"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound } from "lucide-react";
import { changePasswordSchema, type ChangePasswordInput } from "@/lib/validation/auth";
import { changePasswordAction } from "@/lib/actions/auth";
import { Dialog, DialogTrigger, DialogContent } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Input, FieldLabel, FieldError } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";

export function ChangePasswordDialog() {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ChangePasswordInput>({ resolver: zodResolver(changePasswordSchema) });

  const onSubmit = handleSubmit((data) => {
    startTransition(async () => {
      const result = await changePasswordAction(data);
      if (result.success) {
        push({ title: "Password changed", description: "Your other sessions have been signed out.", variant: "success" });
        setOpen(false);
        reset();
      } else {
        if (result.fieldErrors) {
          for (const [field, message] of Object.entries(result.fieldErrors)) {
            setError(field as keyof ChangePasswordInput, { message });
          }
        } else {
          push({ title: "Couldn't change password", description: result.error, variant: "error" });
        }
      }
    });
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        {/* Icon-only below `sm`, matching LogoutButton — it sits next to that
            button in a header that also carries the account name, and a
            full-width label here was squeezing the name into an ellipsis on
            a 390px screen. `aria-label` keeps the icon-only state named. */}
        <Button variant="secondary" size="sm" aria-label="Change password">
          <KeyRound className="size-3.5" aria-hidden />
          <span className="hidden sm:inline">Change password</span>
        </Button>
      </DialogTrigger>
      <DialogContent title="Change password" description="You'll stay signed in here — every other session gets signed out.">
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <FieldLabel htmlFor="currentPassword">Current password</FieldLabel>
            <Input
              id="currentPassword"
              type="password"
              autoComplete="current-password"
              aria-invalid={!!errors.currentPassword}
              {...register("currentPassword")}
            />
            <FieldError>{errors.currentPassword?.message}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="newPassword">New password</FieldLabel>
            <Input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              aria-invalid={!!errors.newPassword}
              {...register("newPassword")}
            />
            <FieldError>{errors.newPassword?.message}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="confirmPassword">Confirm new password</FieldLabel>
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              aria-invalid={!!errors.confirmPassword}
              {...register("confirmPassword")}
            />
            <FieldError>{errors.confirmPassword?.message}</FieldError>
          </div>
          <div className="flex justify-end gap-2.5">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save new password"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
