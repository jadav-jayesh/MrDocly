"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTransition } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Stethoscope,
  Building2,
  Clock,
  Wallet,
  FileText,
  UserRound,
  Star,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Camera,
  Plus,
  X,
} from "lucide-react";
import { profileSchema, DAYS, DAY_LABELS, LANGUAGE_OPTIONS, type ProfileInput, type DayAvailability } from "@/lib/validation/profile";
import { updateProfileAction } from "@/lib/actions/profile";
import { updateProfilePhotoAction, type PhotoActionResult } from "@/lib/actions/photo";
import { initials } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, Select, Textarea, FieldLabel, FieldError } from "@/components/ui/Field";
import { StatusBadge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { LogoutButton } from "@/components/LogoutButton";
import { ChangePasswordDialog } from "@/components/ChangePasswordDialog";
import { cn } from "@/lib/cn";
import type { ActionResult } from "@/lib/actions/types";

/** Card header with an icon-plate — every other page in this app marks a
 * section this way; the profile page's plain-text headers were the one
 * place that didn't, which is exactly what read as unfinished. */
export function SectionHeader({
  icon: Icon,
  plate,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean; strokeWidth?: number }>;
  plate: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
      {/* min-w-0 + a flex basis: without it the action button holds its width
          and squeezes the description into a two-word-per-line column. */}
      <div className="flex min-w-0 flex-1 basis-64 items-start gap-3">
        <span className={`icon-plate size-9 shrink-0 ${plate}`}>
          <Icon className="size-[18px]" aria-hidden strokeWidth={2} />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
          {description ? <p className="mt-0.5 text-[12.5px] text-ink-muted">{description}</p> : null}
        </div>
      </div>
      {action}
    </div>
  );
}

/** JS's `Date.getDay()` is 0=Sunday; `DAYS` is Monday-first, so Sunday maps
 * to the last index. Computed fresh on each call — not hoisted to module
 * scope, which would freeze it at whatever day the server process (or the
 * browser's JS bundle) happened to start on, not "today." */
function todayKey(): (typeof DAYS)[number] {
  const jsDay = new Date().getDay();
  return DAYS[jsDay === 0 ? 6 : jsDay - 1] ?? "mon";
}

function isAvailableNow(availability: Record<string, DayAvailability>): boolean {
  const today = availability[todayKey()];
  if (!today?.enabled) return false;
  const now = new Date();
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  return (today.sessions ?? []).some((session) => {
    const [startH, startM] = session.start.split(":").map(Number);
    const [endH, endM] = session.end.split(":").map(Number);
    const startMinutes = (startH ?? 0) * 60 + (startM ?? 0);
    const endMinutes = (endH ?? 0) * 60 + (endM ?? 0);
    return minutesNow >= startMinutes && minutesNow < endMinutes;
  });
}

export function ProfileForm({
  defaultValues,
  specialties,
  verificationStatus,
  rejectionReason,
  verifiedAt,
  createdAt,
  rating,
  reviewCount,
  photoUrl,
  variant = "self",
  accountEmail,
  onSubmitAction = updateProfileAction,
  onPhotoAction = updateProfilePhotoAction,
}: {
  defaultValues: ProfileInput;
  /**
   * The catalogue, from the server. Not imported as a constant any more:
   * the list is a table an admin edits, so a client bundle can't hold it.
   * The doctor's own current specialty is included even if it has since been
   * retired — see specialtyOptions below.
   */
  specialties: string[];
  verificationStatus: string;
  rejectionReason: string | null;
  verifiedAt: string | null;
  createdAt: string;
  rating: number | null;
  reviewCount: number;
  photoUrl: string | null;
  /**
   * "self" (default) is the doctor editing their own profile — shows the
   * sign-out card. "admin" is an admin editing someone else's doctor profile
   * from `/admin/doctors/[id]`, which hides it (signing out of the account
   * you are looking at isn't a thing). Photo upload is available to both.
   */
  variant?: "self" | "admin";
  /**
   * The doctor's login email. Admin variant only — passing it renders the
   * field and submits it alongside the profile. Kept out of `profileSchema`
   * (and so out of react-hook-form here) because the doctor's own copy of
   * this form must never offer it.
   */
  accountEmail?: string;
  onSubmitAction?: (input: unknown) => Promise<ActionResult>;
  /**
   * Which upload the camera button runs. Defaults to the doctor's own; the
   * admin page passes `adminUpdateDoctorPhotoAction` already bound to the
   * doctor id, so this component never has to know whose profile it is.
   */
  onPhotoAction?: (formData: FormData) => Promise<PhotoActionResult>;
}) {
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  /**
   * A specialty can be retired from the catalogue while doctors still hold
   * it. Dropping it from this list would silently reset the <select> to
   * whatever sits first, and the next save would move a cardiologist to
   * another field without anyone touching that control — so the current
   * value stays selectable, and only its neighbours are the live catalogue.
   */
  const specialtyOptions = defaultValues.specialty && !specialties.includes(defaultValues.specialty)
    ? [defaultValues.specialty, ...specialties]
    : specialties;

  const [photo, setPhoto] = useState(photoUrl);
  const [isPhotoPending, startPhotoTransition] = useTransition();
  const photoInputRef = useRef<HTMLInputElement>(null);

  const onPhotoSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      push({ title: "Unsupported file", description: "Use a JPEG, PNG, or WEBP image.", variant: "error" });
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      push({ title: "Image too large", description: "Max size is 3MB.", variant: "error" });
      return;
    }

    const formData = new FormData();
    formData.set("photo", file);
    startPhotoTransition(async () => {
      const result = await onPhotoAction(formData);
      if (result.success) {
        setPhoto(result.photoUrl);
        push({ title: "Photo updated", variant: "success" });
      } else {
        push({ title: "Couldn't update photo", description: result.error, variant: "error" });
      }
    });
  };

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    getValues,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileInput>({ resolver: zodResolver(profileSchema), defaultValues });

  // Email is tracked outside react-hook-form so `ProfileInput` stays exactly
  // the doctor-facing shape. `savedEmail` is the baseline a successful save
  // re-points, mirroring what `reset(data)` does for the rest of the form.
  const [savedEmail, setSavedEmail] = useState(accountEmail ?? "");
  const [email, setEmail] = useState(accountEmail ?? "");
  const [emailError, setEmailError] = useState<string | null>(null);
  const emailDirty = accountEmail != null && email.trim().toLowerCase() !== savedEmail.toLowerCase();

  const values = watch();
  const languages = values.languages ?? [];
  const availability = (values.availability ?? {}) as Record<string, DayAvailability>;
  const currentDayKey = todayKey();

  // Computed only after mount — "is it available-now" depends on the
  // visitor's clock, which the server rendering this page doesn't know,
  // so this starts neutral and fills in client-side to avoid a hydration
  // mismatch rather than guessing at render time.
  const [availableNow, setAvailableNow] = useState<boolean | null>(null);
  useEffect(() => {
    setAvailableNow(isAvailableNow(availability));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(availability)]);

  const completeness = (() => {
    const checks = [
      (values.clinicName ?? "").length > 0,
      (values.about ?? "").length > 0,
      languages.length > 0,
      Object.values(availability).some((d) => d?.enabled && (d.sessions ?? []).length > 0),
      // `consultationFee` is `string | number` in the form's own shape — a
      // number input hands back the string it holds until zod parses it.
      Number(values.consultationFee ?? 0) > 0,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  })();

  const toggleLanguage = (lang: string) => {
    const next = languages.includes(lang) ? languages.filter((l) => l !== lang) : [...languages, lang];
    setValue("languages", next, { shouldDirty: true });
  };

  const copyMondayToWeekdays = () => {
    const monday = getValues("availability.mon");
    (["tue", "wed", "thu", "fri"] as const).forEach((day) => {
      setValue(`availability.${day}`, { enabled: monday.enabled, sessions: (monday.sessions ?? []).map((s) => ({ ...s })) }, { shouldDirty: true });
    });
    push({ title: "Copied Monday's hours to Tue–Fri", variant: "success" });
  };

  const addSession = (day: (typeof DAYS)[number]) => {
    const current = getValues(`availability.${day}`);
    setValue(
      `availability.${day}`,
      { enabled: true, sessions: [...(current?.sessions ?? []), { start: "09:00", end: "17:00", maxPatients: 1 }] },
      { shouldDirty: true },
    );
  };

  const removeSession = (day: (typeof DAYS)[number], index: number) => {
    const current = getValues(`availability.${day}`);
    setValue(
      `availability.${day}.sessions`,
      (current?.sessions ?? []).filter((_, i) => i !== index),
      { shouldDirty: true },
    );
  };

  const onSubmit = handleSubmit((data) => {
    setEmailError(null);
    startTransition(async () => {
      const result = await onSubmitAction(accountEmail != null ? { ...data, email } : data);
      if (result.success) {
        push({ title: "Profile saved", variant: "success" });
        reset(data); // clears isDirty so the sticky bar reflects the save
        setSavedEmail(email.trim().toLowerCase());
      } else if (result.fieldErrors?.email) {
        // Shown on the field itself — a toast can't say which address is taken.
        setEmailError(result.fieldErrors.email);
      } else {
        push({ title: "Couldn't save profile", description: result.error, variant: "error" });
      }
    });
  });

  return (
    <form onSubmit={onSubmit} className="lg:grid lg:grid-cols-[1fr_21rem] lg:items-start lg:gap-6">
      <div className="space-y-5 pb-4">
        <Card>
          <SectionHeader
            icon={Stethoscope}
            plate="icon-plate-brand"
            title="Professional Verification"
            action={<StatusBadge status={verificationStatus} />}
          />
          {verificationStatus === "rejected" && rejectionReason ? (
            <div className="mx-5 mt-4 flex gap-3 rounded-2xl border border-danger/20 bg-danger-soft p-4">
              <AlertTriangle className="size-5 shrink-0 text-danger" aria-hidden />
              <div>
                <p className="text-[13.5px] font-semibold text-danger">Application rejected</p>
                <p className="mt-0.5 text-[13.5px] text-ink-soft">{rejectionReason}</p>
              </div>
            </div>
          ) : null}
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2 flex items-center gap-4">
              <div className="relative size-16 shrink-0">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- locally-uploaded file under public/, not worth next/image's config for this
                  <img src={photo} alt="" className="size-16 rounded-full object-cover" />
                ) : (
                  <div className="grid size-16 place-items-center rounded-full bg-brand-soft text-[18px] font-bold text-brand">
                    {initials(watch("name") || "Dr", "DR")}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={isPhotoPending}
                  aria-label={variant === "admin" ? "Change this doctor's photo" : "Change profile photo"}
                  className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full border border-border bg-surface text-ink-soft shadow-[var(--shadow-soft)] hover:bg-surface-sunken disabled:opacity-60"
                >
                  <Camera className="size-3.5" aria-hidden />
                </button>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={onPhotoSelected}
                />
              </div>
              <div>
                <p className="text-[13.5px] font-medium text-ink">Profile photo</p>
                <p className="text-[12.5px] text-ink-muted">
                  {isPhotoPending ? "Uploading…" : "JPEG, PNG, or WEBP, up to 3MB."}
                </p>
              </div>
            </div>
            <div>
              <FieldLabel htmlFor="name" required>Full name</FieldLabel>
              <Input id="name" aria-invalid={!!errors.name} {...register("name")} />
              <FieldError>{errors.name?.message}</FieldError>
            </div>
            {accountEmail != null ? (
              <div>
                <FieldLabel htmlFor="accountEmail" required>Login email</FieldLabel>
                <Input
                  id="accountEmail"
                  type="email"
                  autoComplete="off"
                  value={email}
                  aria-invalid={!!emailError}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <FieldError>{emailError ?? undefined}</FieldError>
                <p className="mt-1.5 text-[12px] text-ink-muted">
                  What this doctor signs in with. Nothing is emailed out — tell them yourself.
                </p>
              </div>
            ) : null}
            <div>
              <FieldLabel htmlFor="specialty" required>Primary specialization</FieldLabel>
              <Select id="specialty" aria-invalid={!!errors.specialty} {...register("specialty")}>
                {specialtyOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="qualification" required>Qualification</FieldLabel>
              <Input id="qualification" aria-invalid={!!errors.qualification} {...register("qualification")} />
              <FieldError>{errors.qualification?.message}</FieldError>
            </div>
            <div>
              <FieldLabel htmlFor="registrationNumber" required>Registration number</FieldLabel>
              <Input
                id="registrationNumber"
                aria-invalid={!!errors.registrationNumber}
                {...register("registrationNumber")}
              />
              <FieldError>{errors.registrationNumber?.message}</FieldError>
            </div>
            <div>
              <FieldLabel htmlFor="yearsExperience" required>Years of experience</FieldLabel>
              <Input id="yearsExperience" type="number" min={0} {...register("yearsExperience")} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <SectionHeader icon={Building2} plate="icon-plate-accent" title="Practice Information" />
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="clinicName">Clinic</FieldLabel>
              <Input id="clinicName" {...register("clinicName")} />
            </div>
            <div>
              <FieldLabel htmlFor="city" required>City</FieldLabel>
              <Input id="city" aria-invalid={!!errors.city} {...register("city")} />
              <FieldError>{errors.city?.message}</FieldError>
            </div>
            <div className="sm:col-span-2">
              <FieldLabel htmlFor="languages">Languages</FieldLabel>
              <div className="flex flex-wrap gap-2">
                {LANGUAGE_OPTIONS.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => toggleLanguage(lang)}
                    aria-pressed={languages.includes(lang)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                      languages.includes(lang)
                        ? "border-brand bg-brand-soft text-brand"
                        : "border-border-strong text-ink-soft hover:bg-surface-sunken",
                    )}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <SectionHeader
            icon={Clock}
            plate="icon-plate-success"
            title="Availability"
            description={`"Available today" on your public profile is calculated automatically from these hours and the current time.`}
            action={
              <Button type="button" size="sm" variant="secondary" onClick={copyMondayToWeekdays}>
                <Copy className="size-3.5" aria-hidden />
                Copy Mon → Fri
              </Button>
            }
          />
          <CardContent className="space-y-2.5">
            {DAYS.map((day) => {
              const dayValue = availability[day];
              const sessions = dayValue?.sessions ?? [];
              const isToday = day === currentDayKey;
              return (
                <div
                  key={day}
                  className={cn(
                    "rounded-xl border p-3 transition-colors",
                    dayValue?.enabled ? "border-border" : "border-border bg-surface-sunken/50",
                    isToday && "ring-1 ring-brand/30",
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex w-32 shrink-0 items-center gap-2 text-[13.5px] font-medium text-ink">
                      <Controller
                        control={control}
                        name={`availability.${day}.enabled`}
                        render={({ field }) => (
                          <input
                            type="checkbox"
                            checked={field.value}
                            onChange={(e) => field.onChange(e.target.checked)}
                            className="size-4 accent-[var(--brand)]"
                          />
                        )}
                      />
                      {DAY_LABELS[day]}
                      {isToday ? <span className="text-[11px] font-semibold text-brand">Today</span> : null}
                    </label>
                    <Button type="button" size="sm" variant="ghost" onClick={() => addSession(day)}>
                      <Plus className="size-3.5" aria-hidden />
                      Add session
                    </Button>
                  </div>

                  {sessions.length === 0 ? (
                    <p className="mt-2 text-[12.5px] text-ink-faint">No sessions — add one to open this day.</p>
                  ) : (
                    <div className="mt-2.5 space-y-2">
                      {sessions.map((_, index) => {
                        const overlapError = errors.availability?.[day]?.sessions?.[index]?.start?.message;
                        return (
                          <div key={index}>
                            <div className="flex flex-wrap items-center gap-2.5">
                              {/* One unit, so the range never breaks across
                                  lines with a stranded "to". It fills the row
                                  on a phone and returns to its natural width
                                  from `sm` up.

                                  px-2.5 — the default .field padding clipped
                                  the AM/PM segment of the native 12-hour time
                                  picker at the box edge. */}
                              <div className="flex w-full min-w-0 items-center gap-2 max-[400px]:flex-col max-[400px]:items-stretch sm:w-auto">
                                <Input
                                  type="time"
                                  className="w-full min-w-[6.5rem] px-2 sm:w-36 sm:px-2.5"
                                  aria-invalid={!!overlapError}
                                  disabled={!dayValue?.enabled}
                                  {...register(`availability.${day}.sessions.${index}.start`)}
                                />
                                <span className="shrink-0 text-ink-muted max-[400px]:text-center">to</span>
                                <Input
                                  type="time"
                                  className="w-full min-w-[6.5rem] px-2 sm:w-36 sm:px-2.5"
                                  disabled={!dayValue?.enabled}
                                  {...register(`availability.${day}.sessions.${index}.end`)}
                                />
                              </div>
                              <div className="flex items-center gap-1.5">
                                <Input
                                  type="number"
                                  min={1}
                                  max={50}
                                  className="w-16 px-2.5"
                                  disabled={!dayValue?.enabled}
                                  {...register(`availability.${day}.sessions.${index}.maxPatients`)}
                                />
                                <span className="whitespace-nowrap text-[12px] text-ink-muted">patients / slot</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeSession(day, index)}
                                disabled={sessions.length <= 1}
                                aria-label="Remove session"
                                title={sessions.length <= 1 ? "A day needs at least one session — uncheck the day instead to close it" : "Remove session"}
                                className="ml-auto grid size-7 shrink-0 place-items-center rounded-full text-ink-faint hover:bg-danger-soft hover:text-danger disabled:pointer-events-none disabled:opacity-30"
                              >
                                <X className="size-4" aria-hidden />
                              </button>
                            </div>
                            <FieldError>{overlapError}</FieldError>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <SectionHeader icon={Wallet} plate="icon-plate-warning" title="Commercial Details" />
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="consultationFee" required>Consultation fee (₹)</FieldLabel>
              <Input id="consultationFee" type="number" min={0} {...register("consultationFee")} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <SectionHeader icon={FileText} plate="icon-plate-brand" title="About" />
          <CardContent>
            <Textarea
              rows={4}
              placeholder="A short note patients see on your public profile…"
              {...register("about")}
            />
          </CardContent>
        </Card>

        {variant === "self" ? (
          <Card>
            <SectionHeader icon={UserRound} plate="icon-plate-danger" title="Account" />
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[13.5px] text-ink-muted">Change your login password.</p>
                <ChangePasswordDialog />
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
                <p className="text-[13.5px] text-ink-muted">Sign out of MrDocly on this device.</p>
                {/* The header's sign-out shortcut is desktop-only (`hidden sm:inline-flex`);
                    this is the only sign-out affordance on mobile, where there's no
                    other menu surface for it. */}
                <LogoutButton />
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Sticky save bar — nested inside this column (not a grid sibling)
            so its sticky range is bounded by this column's own height: it
            stays pinned to the viewport bottom for as long as you're
            scrolling through editable content, then scrolls away once you
            pass the last card, instead of floating detached below
            everything or only "sticking" for a few pixels. */}
        <div className="sticky bottom-0 z-10 -mx-4 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-2xl lg:border lg:px-5 lg:shadow-[var(--edge-light),var(--shadow-soft)]">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[12.5px] text-ink-muted">
              {isDirty || emailDirty ? "Unsaved changes" : "All changes saved"}
            </p>
            <Button type="submit" disabled={isPending || (!isDirty && !emailDirty)}>
              {isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>
      </div>

      {/* Sticky sidebar: completeness, verification status, and a live
          preview of what a patient sees — all three update as you type,
          nothing here waits for a save to reflect your edits. */}
      {/* top-[84px]: the page header is its own `sticky top-0` now (see
          dashboard/layout.tsx) at ~67px tall — without this offset this
          aside's sticky position would start at the viewport's true top
          and scroll its own top edge right under the header instead of
          resting below it. */}
      <aside className="mt-5 space-y-5 lg:sticky lg:top-[84px] lg:mt-0">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-semibold text-ink-soft">Profile completeness</p>
            <p className="text-[13px] font-bold tabular-nums text-brand">{completeness}%</p>
          </div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-surface-sunken">
            <div
              className="h-full rounded-full bg-brand transition-all duration-500"
              style={{ width: `${completeness}%` }}
            />
          </div>
          {completeness < 100 ? (
            <p className="mt-2.5 text-[12px] text-ink-muted">
              Add a clinic, bio, language, fee, and weekly hours to complete your profile.
            </p>
          ) : (
            <p className="mt-2.5 flex items-center gap-1.5 text-[12px] font-medium text-success">
              <CheckCircle2 className="size-3.5" aria-hidden />
              Your profile is fully filled out.
            </p>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-semibold text-ink-soft">Verification</p>
            <StatusBadge status={verificationStatus} />
          </div>
          <p className="mt-2 text-[12.5px] leading-relaxed text-ink-muted">
            {verificationStatus === "verified" && verifiedAt
              ? `Verified on ${new Date(verifiedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}.`
              : verificationStatus === "rejected"
                ? "Update the fields our team flagged, then reach out to support to request another review."
                : `Submitted on ${new Date(createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}. Typically reviewed within one business day.`}
          </p>
        </Card>

        <Card className="overflow-hidden p-5">
          <p className="mb-3 text-[13px] font-semibold text-ink-soft">Patient-facing preview</p>
          <div className="flex items-start gap-3">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- locally-uploaded file under public/, not worth next/image's config for this
              <img src={photo} alt="" className="size-12 shrink-0 rounded-full object-cover" />
            ) : (
              <div className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-soft text-[15px] font-bold text-brand">
                {initials(values.name || "Dr", "DR")}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-[14.5px] font-semibold text-ink">{values.name || "Your name"}</p>
              <p className="truncate text-[12.5px] text-ink-muted">{values.specialty}</p>
              <div className="mt-1 flex items-center gap-1">
                {reviewCount > 0 && rating ? (
                  <>
                    <Star className="size-3.5 fill-warning text-warning" aria-hidden />
                    <span className="text-[12px] font-medium text-ink">{rating.toFixed(1)}</span>
                    <span className="text-[11px] text-ink-faint">({reviewCount})</span>
                  </>
                ) : (
                  <span className="text-[11px] font-medium text-ink-faint">No reviews yet</span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-3.5 space-y-1.5 text-[12.5px] text-ink-soft">
            <p>{values.clinicName || "Clinic not set"} · {values.city || "City not set"}</p>
            <p>{languages.length > 0 ? languages.join(", ") : "No languages selected"}</p>
            <p className="font-medium text-ink">₹{values.consultationFee || 0} consultation fee</p>
          </div>

          <div
            className={cn(
              "mt-3.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold",
              availableNow === null
                ? "bg-surface-sunken text-ink-faint"
                : availableNow
                  ? "bg-success-soft text-success"
                  : "bg-surface-sunken text-ink-muted",
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                availableNow ? "bg-success" : "bg-ink-faint",
              )}
            />
            {availableNow === null ? "Checking availability…" : availableNow ? "Available today" : "Not available right now"}
          </div>

          {values.about ? (
            <p className="mt-3.5 line-clamp-3 text-[12.5px] leading-relaxed text-ink-soft">{values.about}</p>
          ) : null}
        </Card>
      </aside>
    </form>
  );
}
