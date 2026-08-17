"use client";

import { useState, useTransition } from "react";
import { Percent } from "lucide-react";
import { setDoctorCommissionAction } from "@/lib/actions/doctors";
import { resolveCommission, formatCommissionPercent } from "@/lib/commission";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, FieldLabel, FieldError } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

/**
 * Per-doctor commission override. Blank = inherit the platform default, which
 * is why this is a plain controlled string rather than a number: "" and 0 are
 * different answers ("use the global rate" vs "this doctor pays nothing"),
 * and a numeric input would collapse them.
 */
export function DoctorCommissionCard({
  doctorId,
  commissionPercent,
  defaultCommissionPercent,
  commissionEnabled,
}: {
  doctorId: string;
  commissionPercent: number | null;
  defaultCommissionPercent: number;
  /** Platform master switch. Off = this doctor is billed nothing whatever the rate below says. */
  commissionEnabled: boolean;
}) {
  const [value, setValue] = useState(commissionPercent == null ? "" : String(commissionPercent));
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const saved = commissionPercent == null ? "" : String(commissionPercent);
  const isDirty = value.trim() !== saved;

  // Preview reflects what's typed, so the admin sees the effect before saving.
  const previewRaw = value.trim() === "" ? null : Number(value);
  const preview = resolveCommission(
    previewRaw != null && Number.isFinite(previewRaw) ? previewRaw : null,
    defaultCommissionPercent,
    commissionEnabled,
  );

  const onSave = () => {
    setError(null);
    startTransition(async () => {
      const result = await setDoctorCommissionAction({ doctorId, commissionPercent: value.trim() });
      if (result.success) {
        push({ title: "Commission updated", variant: "success" });
      } else {
        setError(result.fieldErrors?.commissionPercent ?? result.error);
      }
    });
  };

  return (
    <Card>
      <div className="flex items-center gap-3 border-b border-border px-5 py-4">
        <span className="icon-plate icon-plate-warning size-9 shrink-0">
          <Percent className="size-[18px]" aria-hidden strokeWidth={2} />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold text-ink">Platform commission</h2>
          <p className="mt-0.5 text-[13px] text-ink-muted">
            Leave blank to use the platform default ({formatCommissionPercent(defaultCommissionPercent)}).
          </p>
        </div>
      </div>

      {!commissionEnabled ? (
        <div className="border-b border-border bg-surface-sunken px-5 py-3">
          <p className="text-[12.5px] text-ink-soft">
            Commission is switched off platform-wide, so this doctor is currently billed nothing. The rate
            below is saved for when it&apos;s switched back on in Settings.
          </p>
        </div>
      ) : null}

      <CardContent className="grid gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="commissionPercent">Commission for this doctor</FieldLabel>
          <div className="relative">
            <Input
              id="commissionPercent"
              type="number"
              min={0}
              max={100}
              step="0.01"
              inputMode="decimal"
              placeholder={`Default — ${defaultCommissionPercent}`}
              className="pr-8"
              value={value}
              aria-invalid={!!error}
              onChange={(e) => setValue(e.target.value)}
            />
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[13px] text-ink-faint">
              %
            </span>
          </div>
          <FieldError>{error ?? undefined}</FieldError>
        </div>

        <div className="flex flex-col justify-center rounded-xl border border-border bg-surface-sunken px-4 py-3">
          <p className="text-[12.5px] font-semibold text-ink-soft">Effective rate</p>
          <p className="mt-0.5 text-[1.25rem] font-bold tabular-nums text-ink">
            {formatCommissionPercent(preview.percent)}
          </p>
          <p className="text-[12px] text-ink-muted">
            {preview.source === "disabled"
              ? "Commission switched off platform-wide"
              : preview.source === "override"
                ? "Individual override"
                : "Inherited from platform default"}
          </p>
        </div>
      </CardContent>

      <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-4">
        <p className="text-[12px] text-ink-muted">
          Applies to future payments only — captured ones keep their original rate.
        </p>
        <div className="flex items-center gap-2">
          {commissionPercent != null ? (
            <Button
              variant="secondary"
              size="sm"
              disabled={isPending}
              onClick={() => {
                setValue("");
                setError(null);
                startTransition(async () => {
                  const result = await setDoctorCommissionAction({ doctorId, commissionPercent: "" });
                  if (result.success) push({ title: "Using platform default", variant: "success" });
                  else setError(result.fieldErrors?.commissionPercent ?? result.error);
                });
              }}
            >
              Use default
            </Button>
          ) : null}
          <Button size="sm" disabled={isPending || !isDirty} onClick={onSave}>
            {isPending ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
    </Card>
  );
}
