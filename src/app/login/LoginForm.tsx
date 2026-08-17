"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import Link from "next/link";
import { Mail, Lock, Eye, EyeOff, ArrowRight } from "lucide-react";
import { loginSchema, type LoginInput } from "@/lib/validation/auth";
import { loginAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/Button";
import { FieldLabel, FieldError } from "@/components/ui/Field";

export function LoginForm() {
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  const onSubmit = (data: LoginInput) => {
    setFormError(null);
    startTransition(async () => {
      const result = await loginAction(data);
      if (!result.success) setFormError(result.error);
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {formError ? (
        <p
          role="alert"
          className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-[13px] leading-relaxed text-danger"
        >
          {formError}
        </p>
      ) : null}

      <div>
        <FieldLabel htmlFor="email" required>Email</FieldLabel>
        <div className="relative">
          <Mail
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
            aria-hidden
          />
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="Enter your email"
            aria-invalid={!!errors.email}
            className="field h-12 pl-11"
            {...register("email")}
          />
        </div>
        <FieldError>{errors.email?.message}</FieldError>
      </div>

      <div>
        <FieldLabel htmlFor="password" required>Password</FieldLabel>
        <div className="relative">
          <Lock
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
            aria-hidden
          />
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            aria-invalid={!!errors.password}
            className="field h-12 pl-11 pr-11"
            {...register("password")}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-faint transition-colors hover:text-ink-soft"
          >
            {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          </button>
        </div>
        <FieldError>{errors.password?.message}</FieldError>
      </div>

      {/* No "Forgot password?" link on purpose: there is no self-service
          reset in this app. Recovery is an admin issuing a temporary
          password (adminResetPasswordAction), which is what the support
          block below the form points at. */}
      <Button type="submit" className="mt-1 h-12 w-full" disabled={isPending}>
        {isPending ? "Signing in…" : "Sign in"}
        {!isPending ? <ArrowRight className="size-4" aria-hidden /> : null}
      </Button>

      <div className="flex items-center gap-3 pt-1">
        <span className="h-px flex-1 bg-border" />
        <span className="text-[12px] text-ink-faint">or</span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <Link
        href="/register"
        className="flex h-12 w-full items-center justify-center rounded-xl border border-border bg-surface text-[13.5px] text-ink-muted transition-colors hover:bg-surface-sunken"
      >
        New here?&nbsp;<span className="font-semibold text-brand">Create a doctor account</span>
      </Link>
    </form>
  );
}
