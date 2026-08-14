"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, MessageCircle } from "lucide-react";
import { platformSettingsSchema, type PlatformSettingsInput } from "@/lib/validation/settings";
import { updatePlatformSettingsAction } from "@/lib/actions/settings";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, FieldLabel, FieldError } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

export function SettingsForm({ defaultValues }: { defaultValues: PlatformSettingsInput }) {
  const { push } = useToast();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<PlatformSettingsInput>({ resolver: zodResolver(platformSettingsSchema), defaultValues });

  const onSubmit = handleSubmit(async (data) => {
    const result = await updatePlatformSettingsAction(data);
    if (result.success) {
      push({ title: "Support contact updated", variant: "success" });
    } else {
      if (result.fieldErrors) {
        for (const [field, message] of Object.entries(result.fieldErrors)) {
          setError(field as keyof PlatformSettingsInput, { message });
        }
      }
      push({ title: "Couldn't save", description: result.error, variant: "error" });
    }
  });

  return (
    <form onSubmit={onSubmit}>
      <Card>
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-[15px] font-semibold text-ink">Support contact</h2>
          <p className="mt-0.5 text-[13px] text-ink-muted">
            Shown on the login page so a doctor who&apos;s locked out knows how to reach you.
          </p>
        </div>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="supportEmail">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="size-3.5" aria-hidden />
                Support email
              </span>
            </FieldLabel>
            <Input id="supportEmail" type="email" aria-invalid={!!errors.supportEmail} {...register("supportEmail")} />
            <FieldError>{errors.supportEmail?.message}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="supportWhatsapp">
              <span className="inline-flex items-center gap-1.5">
                <MessageCircle className="size-3.5" aria-hidden />
                Support WhatsApp number
              </span>
            </FieldLabel>
            <Input
              id="supportWhatsapp"
              type="tel"
              placeholder="+91 98765 43210"
              aria-invalid={!!errors.supportWhatsapp}
              {...register("supportWhatsapp")}
            />
            <FieldError>{errors.supportWhatsapp?.message}</FieldError>
          </div>
        </CardContent>
        <div className="flex justify-end border-t border-border px-5 py-4">
          <Button type="submit" disabled={isSubmitting || !isDirty}>
            {isSubmitting ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </Card>
    </form>
  );
}
