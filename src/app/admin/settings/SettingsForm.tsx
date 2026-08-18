"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, MessageCircle, QrCode, Percent, Clock, IndianRupee, AlertTriangle, CheckCircle2 } from "lucide-react";
import { platformSettingsSchema, type PlatformSettingsInput } from "@/lib/validation/settings";
import { updatePlatformSettingsAction } from "@/lib/actions/settings";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, FieldLabel, FieldError } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { isSameWaNumber } from "@/lib/whatsapp-link";

export function SettingsForm({
  defaultValues,
  detectedWhatsapp,
}: {
  defaultValues: PlatformSettingsInput;
  /** What Meta reports for WHATSAPP_PHONE_NUMBER_ID; null if it couldn't be read. */
  detectedWhatsapp: string | null;
}) {
  const { push } = useToast();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    watch,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<PlatformSettingsInput>({ resolver: zodResolver(platformSettingsSchema), defaultValues });

  // The rate field stays visible but inert while commission is switched off —
  // the admin needs to see what rate is waiting to resume, not lose it.
  const commissionEnabled = watch("commissionEnabled");

  // Compared against what's in the box right now, not what was last saved, so
  // the admin sees the verdict while typing instead of after a failed submit.
  // Three states, not two: an empty field is unconfigured, and calling that a
  // match would be a green tick on a booking number nobody has set.
  const bookingWhatsapp = watch("bookingWhatsapp");
  const bookingNumberStatus = !detectedWhatsapp
    ? "unknown"
    : !bookingWhatsapp?.trim()
      ? "unset"
      : isSameWaNumber(bookingWhatsapp, detectedWhatsapp)
        ? "match"
        : "mismatch";

  const onSubmit = handleSubmit(async (data) => {
    const result = await updatePlatformSettingsAction(data);
    if (result.success) {
      // Re-baseline to what was just saved, or isDirty stays true forever:
      // the Save button never re-disables and the footer keeps claiming
      // there are unsaved changes.
      reset(data);
      push({ title: "Settings saved", variant: "success" });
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
      {/* One card per section, two columns from `lg` up.
          This used to be a single tall card inside a centred max-w-3xl
          column, which left most of a wide screen empty and floated the
          fields away from the page heading. Still one form and one Save —
          the split is layout only, so nothing can be saved half-applied. */}
      <div className="space-y-5">
        <Card>
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-[15px] font-semibold text-ink">Support contact</h2>
            <p className="mt-0.5 text-[13px] text-ink-muted">
              Shown on the login page so a doctor who&apos;s locked out knows how to reach you.
            </p>
          </div>
          <CardContent className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div>
              <FieldLabel htmlFor="supportEmail" required>
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="size-3.5" aria-hidden />
                  Support email
                </span>
              </FieldLabel>
              <Input id="supportEmail" type="email" aria-invalid={!!errors.supportEmail} {...register("supportEmail")} />
              <FieldError>{errors.supportEmail?.message}</FieldError>
            </div>
            <div>
              <FieldLabel htmlFor="supportWhatsapp" required>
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
            <div className="sm:col-span-2 xl:col-span-1">
              <FieldLabel htmlFor="bookingWhatsapp">
                <span className="inline-flex items-center gap-1.5">
                  <QrCode className="size-3.5" aria-hidden />
                  Patient booking WhatsApp number
                </span>
              </FieldLabel>
              <Input
                id="bookingWhatsapp"
                type="tel"
                placeholder="+91 98765 43210"
                aria-invalid={!!errors.bookingWhatsapp}
                {...register("bookingWhatsapp")}
              />
              <FieldError>{errors.bookingWhatsapp?.message}</FieldError>
              <p className="mt-1.5 text-[12.5px] text-ink-muted">
                The number behind your WhatsApp Business account — what patients message to book. Every
                doctor&apos;s booking QR code encodes this, so getting it wrong means reprinting them.
              </p>

              {/* Read live from Meta rather than described in prose. An admin
                  has no other way to see which number WHATSAPP_PHONE_NUMBER_ID
                  actually belongs to — the id is opaque — so without this the
                  only way to find out is to print a QR and watch bookings
                  fail to arrive. Absent entirely when Meta can't be reached:
                  silence is honest, a guess is not. */}
              {bookingNumberStatus === "mismatch" ? (
                <p className="mt-2 flex gap-2 rounded-xl border border-danger/20 bg-danger-soft px-3 py-2 text-[12.5px] leading-relaxed text-danger">
                  <AlertTriangle aria-hidden className="mt-px size-4 shrink-0" />
                  <span>
                    This doesn&apos;t match your WhatsApp Business account, which Meta reports as{" "}
                    <strong className="font-semibold">{detectedWhatsapp}</strong>. Patients scanning a
                    doctor&apos;s QR reach nobody.
                  </span>
                </p>
              ) : bookingNumberStatus === "match" ? (
                <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-success">
                  <CheckCircle2 aria-hidden className="size-3.5 shrink-0" />
                  Matches your WhatsApp Business account.
                </p>
              ) : bookingNumberStatus === "unset" ? (
                <p className="mt-2 text-[12.5px] text-ink-muted">
                  Your WhatsApp Business account is <strong className="font-semibold text-ink">{detectedWhatsapp}</strong>.
                </p>
              ) : null}
            </div>
          </CardContent>
        </Card>

        {/* Commission and Payouts are the two halves of the same question —
            what the platform keeps, and when the rest reaches the doctor — so
            they sit side by side. Support contact spans the full width above
            them: three cards in two columns always strands one, and it was
            leaving a column-height gap under the shortest. */}
        <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
          <Card>
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-[15px] font-semibold text-ink">Commission</h2>
              <p className="mt-0.5 text-[13px] text-ink-muted">
                Charged on every doctor who has no rate of their own. Set a doctor&apos;s individual rate from
                their profile under Doctor Management.
              </p>
            </div>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface-sunken px-4 py-3">
                <div>
                  <p className="text-[13.5px] font-semibold text-ink">Charge commission</p>
                  <p className="mt-0.5 text-[12.5px] text-ink-muted">
                    {commissionEnabled
                      ? "Every captured payment is split at the rate below."
                      : "Free for doctors — nothing is deducted from any payment, including from doctors on an individual rate."}
                  </p>
                </div>
                <label className="relative inline-flex shrink-0 cursor-pointer items-center">
                  <input
                    type="checkbox"
                    role="switch"
                    aria-label="Charge commission"
                    className="peer sr-only"
                    {...register("commissionEnabled")}
                  />
                  <span className="block h-6 w-11 rounded-full bg-border-strong transition-colors peer-checked:bg-brand peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand" />
                  <span className="pointer-events-none absolute left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-5" />
                </label>
              </div>

              <div className="sm:w-1/2 sm:pr-2">
                <FieldLabel htmlFor="defaultCommissionPercent" required>
                  <span className="inline-flex items-center gap-1.5">
                    <Percent className="size-3.5" aria-hidden />
                    Default commission
                  </span>
                </FieldLabel>
                <div className="relative">
                  <Input
                    id="defaultCommissionPercent"
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    inputMode="decimal"
                    // readOnly, not disabled: a disabled field submits no value at
                    // all, so saving while commission is off would fail validation
                    // on a rate the admin never touched.
                    className={commissionEnabled ? "pr-8" : "pr-8 cursor-not-allowed opacity-55"}
                    readOnly={!commissionEnabled}
                    aria-invalid={!!errors.defaultCommissionPercent}
                    {...register("defaultCommissionPercent")}
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[13px] text-ink-faint">
                    %
                  </span>
                </div>
                <FieldError>{errors.defaultCommissionPercent?.message}</FieldError>
                <p className="mt-1.5 text-[12px] text-ink-muted">
                  {commissionEnabled
                    ? "Applies to future payments only — already-captured payments keep the rate that applied at the time."
                    : "Kept for when commission is switched back on. Payments captured while it's off stay free forever."}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="mt-5 lg:mt-0">
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-[15px] font-semibold text-ink">Payouts</h2>
              <p className="mt-0.5 text-[13px] text-ink-muted">
                How long a patient&apos;s payment waits before a doctor can be paid it, and the smallest transfer worth
                making.
              </p>
            </div>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="payoutHoldDays" required>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="size-3.5" aria-hidden />
                    Hold period (days)
                  </span>
                </FieldLabel>
                <Input
                  id="payoutHoldDays"
                  type="number"
                  min={0}
                  max={30}
                  inputMode="numeric"
                  aria-invalid={!!errors.payoutHoldDays}
                  {...register("payoutHoldDays")}
                />
                <FieldError>{errors.payoutHoldDays?.message}</FieldError>
                <p className="mt-1.5 text-[12px] text-ink-muted">
                  Must cover PhonePe&apos;s own settlement to your bank — a shorter hold means paying doctors out of your
                  own float, before their patients&apos; money has arrived.
                </p>
              </div>
              <div>
                <FieldLabel htmlFor="minPayoutRupees" required>
                  <span className="inline-flex items-center gap-1.5">
                    <IndianRupee className="size-3.5" aria-hidden />
                    Minimum payout
                  </span>
                </FieldLabel>
                <Input
                  id="minPayoutRupees"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  aria-invalid={!!errors.minPayoutRupees}
                  {...register("minPayoutRupees")}
                />
                <FieldError>{errors.minPayoutRupees?.message}</FieldError>
                <p className="mt-1.5 text-[12px] text-ink-muted">
                  A balance below this rolls into the next run instead of spending a transfer fee on it.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Full width under both columns: one Save for the whole form, so it
            can't read as belonging to whichever card it happens to sit
            under. */}
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <p className="text-[12.5px] text-ink-muted">
              {isDirty ? "You have unsaved changes." : "All changes saved."}
            </p>
            <Button type="submit" disabled={isSubmitting || !isDirty}>
              {isSubmitting ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </Card>
      </div>
    </form>
  );
}
