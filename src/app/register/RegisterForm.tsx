"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { registerSchema, type RegisterInput } from "@/lib/validation/auth";
import { registerAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input, Select, FieldLabel, FieldError } from "@/components/ui/Field";

/** `specialties` comes from the catalogue table via the page — see src/lib/data/specialties.ts. */
export function RegisterForm({ specialties }: { specialties: string[] }) {
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });

  const onSubmit = (data: RegisterInput) => {
    setFormError(null);
    startTransition(async () => {
      const result = await registerAction(data);
      if (!result.success) {
        setFormError(result.error);
        if (result.fieldErrors) {
          for (const [field, message] of Object.entries(result.fieldErrors)) {
            setError(field as keyof RegisterInput, { message });
          }
        }
      }
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {formError ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-[13.5px] text-danger">
          {formError}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="name" required>Full name</FieldLabel>
          <Input id="name" autoComplete="name" aria-invalid={!!errors.name} {...register("name")} />
          <FieldError>{errors.name?.message}</FieldError>
        </div>
        <div>
          <FieldLabel htmlFor="email" required>Email</FieldLabel>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            aria-invalid={!!errors.email}
            {...register("email")}
          />
          <FieldError>{errors.email?.message}</FieldError>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="password" required>Password</FieldLabel>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            {...register("password")}
          />
          <FieldError>{errors.password?.message}</FieldError>
        </div>
        <div>
          <FieldLabel htmlFor="confirmPassword" required>Confirm password</FieldLabel>
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.confirmPassword}
            {...register("confirmPassword")}
          />
          <FieldError>{errors.confirmPassword?.message}</FieldError>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="specialty" required>Specialty</FieldLabel>
          <Select id="specialty" aria-invalid={!!errors.specialty} {...register("specialty")}>
            <option value="">Choose one</option>
            {specialties.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          <FieldError>{errors.specialty?.message}</FieldError>
        </div>
        <div>
          <FieldLabel htmlFor="qualification" required>Qualification</FieldLabel>
          <Input
            id="qualification"
            placeholder="MBBS, MD"
            aria-invalid={!!errors.qualification}
            {...register("qualification")}
          />
          <FieldError>{errors.qualification?.message}</FieldError>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <FieldLabel htmlFor="registrationNumber" required>Registration No.</FieldLabel>
          <Input id="registrationNumber" aria-invalid={!!errors.registrationNumber} {...register("registrationNumber")} />
          <FieldError>{errors.registrationNumber?.message}</FieldError>
        </div>
        <div>
          <FieldLabel htmlFor="city" required>City</FieldLabel>
          <Input id="city" aria-invalid={!!errors.city} {...register("city")} />
          <FieldError>{errors.city?.message}</FieldError>
        </div>
        <div>
          <FieldLabel htmlFor="yearsExperience" required>Years experience</FieldLabel>
          <Input
            id="yearsExperience"
            type="number"
            min={0}
            aria-invalid={!!errors.yearsExperience}
            {...register("yearsExperience")}
          />
          <FieldError>{errors.yearsExperience?.message}</FieldError>
        </div>
      </div>

      <div>
        <FieldLabel htmlFor="consultationFee" required>Consultation fee (₹)</FieldLabel>
        <Input
          id="consultationFee"
          type="number"
          min={0}
          aria-invalid={!!errors.consultationFee}
          {...register("consultationFee")}
        />
        <FieldError>{errors.consultationFee?.message}</FieldError>
      </div>

      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? "Creating account…" : "Create doctor account"}
      </Button>

      <p className="text-[12.5px] leading-relaxed text-ink-muted">
        Next, our team verifies your registration number before your dashboard unlocks — usually
        within one business day.
      </p>
    </form>
  );
}
