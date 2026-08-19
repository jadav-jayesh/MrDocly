"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus, Copy, Check } from "lucide-react";
import { addDoctorSchema, type AddDoctorInput } from "@/lib/validation/users";
import { addDoctorAction } from "@/lib/actions/users";
import { Dialog, DialogTrigger, DialogContent } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Input, Select, FieldLabel, FieldError } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";

/**
 * Onboards a doctor who signed up over a phone call rather than through
 * /register. Two-stage, same shape as InviteAdminDialog: fill the form, then
 * a one-time reveal of the generated temp password the admin passes on
 * out-of-band. The plaintext is never stored and never shown again, so the
 * reveal stage can only be dismissed by an explicit "Done".
 */
/** `specialties` comes from the catalogue table via the page — see src/lib/data/specialties.ts. */
export function AddDoctorDialog({ specialties }: { specialties: string[] }) {
  const [open, setOpen] = useState(false);
  const [created, setCreated] = useState<{ name: string; tempPassword: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<AddDoctorInput>({
    resolver: zodResolver(addDoctorSchema),
    defaultValues: { yearsExperience: 0, consultationFee: 0 },
  });

  const onSubmit = handleSubmit((data) => {
    startTransition(async () => {
      const result = await addDoctorAction(data);
      if (result.success) {
        setCreated({ name: data.name, tempPassword: result.tempPassword });
        reset();
      } else if (result.fieldErrors) {
        for (const [field, message] of Object.entries(result.fieldErrors)) {
          setError(field as keyof AddDoctorInput, { message });
        }
      } else {
        push({ title: "Couldn't create doctor", description: result.error, variant: "error" });
      }
    });
  });

  const onCopy = () => {
    if (!created) return;
    navigator.clipboard.writeText(created.tempPassword).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const close = () => {
    setOpen(false);
    setCreated(null);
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
        <Button size="sm">
          <UserPlus className="size-3.5" aria-hidden />
          Add doctor
        </Button>
      </DialogTrigger>

      {created ? (
        <DialogContent
          title="Doctor account created"
          description={`Share this password with ${created.name} yourself — it won't be shown again. They should change it after their first sign-in.`}
        >
          <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-sunken px-4 py-3">
            <code className="flex-1 select-all font-mono text-[14px] tracking-wide text-ink">
              {created.tempPassword}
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
          className="max-w-lg"
          title="Add a doctor"
          description="Creates the account with a generated temp password, already verified — adding them here is the verification. They can fill in the rest of their profile once they sign in."
        >
          {/* Eight fields don't fit a short laptop window; the actions stay
              outside the scroll area so Create is never scrolled off. */}
          <form onSubmit={onSubmit}>
            <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="doctor-name" required>Full name</FieldLabel>
                  <Input id="doctor-name" autoComplete="off" {...register("name")} />
                  <FieldError>{errors.name?.message}</FieldError>
                </div>
                <div>
                  <FieldLabel htmlFor="doctor-email" required>Email</FieldLabel>
                  <Input id="doctor-email" type="email" autoComplete="off" {...register("email")} />
                  <FieldError>{errors.email?.message}</FieldError>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="doctor-specialty" required>Specialty</FieldLabel>
                  <Select id="doctor-specialty" defaultValue="" {...register("specialty")}>
                    <option value="" disabled>
                      Choose a specialty
                    </option>
                    {specialties.map((specialty) => (
                      <option key={specialty} value={specialty}>
                        {specialty}
                      </option>
                    ))}
                  </Select>
                  <FieldError>{errors.specialty?.message}</FieldError>
                </div>
                <div>
                  <FieldLabel htmlFor="doctor-qualification" required>Qualification</FieldLabel>
                  <Input id="doctor-qualification" placeholder="MBBS, MD" {...register("qualification")} />
                  <FieldError>{errors.qualification?.message}</FieldError>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="doctor-registration" required>Registration number</FieldLabel>
                  <Input id="doctor-registration" {...register("registrationNumber")} />
                  <FieldError>{errors.registrationNumber?.message}</FieldError>
                </div>
                <div>
                  <FieldLabel htmlFor="doctor-city" required>City</FieldLabel>
                  <Input id="doctor-city" {...register("city")} />
                  <FieldError>{errors.city?.message}</FieldError>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="doctor-experience" required>Years of experience</FieldLabel>
                  <Input
                    id="doctor-experience"
                    type="number"
                    min={0}
                    max={70}
                    inputMode="numeric"
                    {...register("yearsExperience")}
                  />
                  <FieldError>{errors.yearsExperience?.message}</FieldError>
                </div>
                <div>
                  <FieldLabel htmlFor="doctor-fee" required>Consultation fee (₹)</FieldLabel>
                  <Input
                    id="doctor-fee"
                    type="number"
                    min={0}
                    inputMode="numeric"
                    {...register("consultationFee")}
                  />
                  <FieldError>{errors.consultationFee?.message}</FieldError>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-4">
              <Button type="button" variant="secondary" onClick={close} disabled={isPending}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Creating…" : "Create doctor"}
              </Button>
            </div>
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
