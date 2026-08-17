"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { adminProfileSchema, type AdminProfileInput } from "@/lib/validation/users";
import { updateOwnProfileAction } from "@/lib/actions/users";
import { Button } from "@/components/ui/Button";
import { Input, FieldLabel, FieldError } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";

export function AdminProfileForm({ defaultValues }: { defaultValues: AdminProfileInput }) {
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<AdminProfileInput>({ resolver: zodResolver(adminProfileSchema), defaultValues });

  const onSubmit = handleSubmit((data) => {
    startTransition(async () => {
      const result = await updateOwnProfileAction(data);
      if (result.success) {
        // Re-baseline the form to what was just saved, so `isDirty` goes
        // back to false and the Save button disables again.
        reset(data);
        push({ title: "Profile updated", variant: "success" });
      } else if (result.fieldErrors) {
        for (const [field, message] of Object.entries(result.fieldErrors)) {
          setError(field as keyof AdminProfileInput, { message });
        }
      } else {
        push({ title: "Couldn't save profile", description: result.error, variant: "error" });
      }
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <FieldLabel htmlFor="admin-name" required>Full name</FieldLabel>
        <Input id="admin-name" autoComplete="name" {...register("name")} />
        <FieldError>{errors.name?.message}</FieldError>
      </div>
      <div>
        <FieldLabel htmlFor="admin-email" required>Email</FieldLabel>
        <Input id="admin-email" type="email" autoComplete="email" {...register("email")} />
        <FieldError>{errors.email?.message}</FieldError>
        <p className="mt-1.5 text-[12.5px] text-ink-muted">
          This is your login email. Changing it changes how you sign in.
        </p>
      </div>
      <div className="flex justify-end pt-1">
        <Button type="submit" disabled={isPending || !isDirty}>
          {isPending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
