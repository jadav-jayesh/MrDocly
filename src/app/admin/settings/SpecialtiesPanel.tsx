"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Pencil, EyeOff, Eye, Stethoscope } from "lucide-react";
import {
  createSpecialtySchema,
  updateSpecialtySchema,
  type CreateSpecialtyInput,
  type CreateSpecialtyOutput,
  type UpdateSpecialtyInput,
  type UpdateSpecialtyOutput,
} from "@/lib/validation/specialties";
import { createSpecialtyAction, updateSpecialtyAction, setSpecialtyActiveAction } from "@/lib/actions/specialties";
import { Card } from "@/components/ui/Card";
import { Dialog, DialogTrigger, DialogContent } from "@/components/ui/Dialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Button } from "@/components/ui/Button";
import { Input, Textarea, FieldLabel, FieldError } from "@/components/ui/Field";
import { StatusBadge } from "@/components/ui/Badge";
import { Table, type TableColumn } from "@/components/ui/Table";
import { useToast } from "@/components/ui/Toast";

export type SpecialtyAdminRow = {
  id: string;
  name: string;
  active: boolean;
  sortOrder: number;
  keywords: string[];
  /** How many doctors hold this specialty — what makes retiring it a decision rather than a click. */
  doctorCount: number;
};

const KEYWORDS_HINT =
  "One per line. A patient's WhatsApp message is matched against these to route them here — leave it empty and this specialty is pickable but never auto-suggested.";

function AddSpecialtyDialog() {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CreateSpecialtyInput, unknown, CreateSpecialtyOutput>({ resolver: zodResolver(createSpecialtySchema) });

  const onSubmit = handleSubmit((data) => {
    startTransition(async () => {
      const result = await createSpecialtyAction(data);
      if (result.success) {
        push({ title: `Added ${data.name}`, variant: "success" });
        reset();
        setOpen(false);
      } else if (result.fieldErrors) {
        for (const [field, message] of Object.entries(result.fieldErrors)) {
          setError(field as keyof CreateSpecialtyInput, { message });
        }
      } else {
        push({ title: "Couldn't add specialty", description: result.error, variant: "error" });
      }
    });
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="size-4" aria-hidden />
          Add specialty
        </Button>
      </DialogTrigger>
      <DialogContent
        title="Add a specialty"
        description="It becomes selectable on registration and on every doctor profile straight away."
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <FieldLabel htmlFor="new-specialty-name" required>Name</FieldLabel>
            <Input id="new-specialty-name" placeholder="e.g. Urology" aria-invalid={!!errors.name} {...register("name")} />
            <FieldError>{errors.name?.message}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="new-specialty-keywords">Symptom keywords</FieldLabel>
            <Textarea id="new-specialty-keywords" rows={4} placeholder={"kidney\nbladder\nurine"} {...register("keywords")} />
            <p className="mt-1.5 text-[12px] leading-relaxed text-ink-muted">{KEYWORDS_HINT}</p>
            <FieldError>{errors.keywords?.message}</FieldError>
          </div>
          <div className="flex justify-end gap-2.5">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Adding…" : "Add specialty"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditSpecialtyDialog({ specialty }: { specialty: SpecialtyAdminRow }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<UpdateSpecialtyInput, unknown, UpdateSpecialtyOutput>({
    resolver: zodResolver(updateSpecialtySchema),
    defaultValues: {
      id: specialty.id,
      name: specialty.name,
      sortOrder: specialty.sortOrder,
      keywords: specialty.keywords.join("\n"),
    },
  });

  const onSubmit = handleSubmit((data) => {
    startTransition(async () => {
      const result = await updateSpecialtyAction(data);
      if (result.success) {
        push({ title: `Saved ${data.name}`, variant: "success" });
        setOpen(false);
      } else if (result.fieldErrors) {
        for (const [field, message] of Object.entries(result.fieldErrors)) {
          setError(field as keyof UpdateSpecialtyInput, { message });
        }
      } else {
        push({ title: "Couldn't save specialty", description: result.error, variant: "error" });
      }
    });
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost" className="size-9 px-0" aria-label={`Edit ${specialty.name}`} title="Edit">
          <Pencil className="size-4" aria-hidden />
        </Button>
      </DialogTrigger>
      <DialogContent
        title={`Edit ${specialty.name}`}
        description={
          specialty.doctorCount > 0
            ? `Renaming this also renames it on ${specialty.doctorCount} doctor${specialty.doctorCount === 1 ? "" : "s"} — their profiles stay valid.`
            : "No doctor holds this specialty yet."
        }
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <input type="hidden" {...register("id")} />
          <div>
            <FieldLabel htmlFor={`name-${specialty.id}`} required>Name</FieldLabel>
            <Input id={`name-${specialty.id}`} aria-invalid={!!errors.name} {...register("name")} />
            <FieldError>{errors.name?.message}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor={`order-${specialty.id}`}>Position</FieldLabel>
            <Input id={`order-${specialty.id}`} type="number" min={0} max={999} {...register("sortOrder")} />
            {/* Worth saying out loud: the number is doing two jobs, and the
                second one is invisible from this screen. */}
            <p className="mt-1.5 text-[12px] leading-relaxed text-ink-muted">
              Where it sits in every picker — and, where keywords overlap, which specialty a WhatsApp patient is
              matched to first.
            </p>
            <FieldError>{errors.sortOrder?.message}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor={`keywords-${specialty.id}`}>Symptom keywords</FieldLabel>
            <Textarea id={`keywords-${specialty.id}`} rows={5} {...register("keywords")} />
            <p className="mt-1.5 text-[12px] leading-relaxed text-ink-muted">{KEYWORDS_HINT}</p>
            <FieldError>{errors.keywords?.message}</FieldError>
          </div>
          <div className="flex justify-end gap-2.5">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The specialty catalogue — the list a doctor picks from on registration and
 * on their profile, and the one the WhatsApp booking flow filters by.
 *
 * It used to be a hardcoded array in src/lib/validation/auth.ts, so adding a
 * specialty meant a code change and a deploy. Living here means operations
 * can extend it, and the symptom keywords ride along on the same row —
 * a specialty an admin can add but whose symptoms nothing matches is only
 * half dynamic, and the missing half fails silently.
 */
export function SpecialtiesPanel({ specialties }: { specialties: SpecialtyAdminRow[] }) {
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const activeCount = specialties.filter((s) => s.active).length;

  const onToggle = (specialty: SpecialtyAdminRow) => {
    startTransition(async () => {
      const result = await setSpecialtyActiveAction(specialty.id, !specialty.active);
      if (result.success) {
        push({
          title: specialty.active ? `Retired ${specialty.name}` : `Reactivated ${specialty.name}`,
          variant: "success",
        });
      } else {
        push({ title: "Couldn't update specialty", description: result.error, variant: "error" });
      }
    });
  };

  const columns: TableColumn<SpecialtyAdminRow>[] = [
    {
      key: "name",
      header: "Specialty",
      cellClassName: "whitespace-nowrap",
      render: (specialty) => (
        <div>
          <p className="font-medium text-ink">{specialty.name}</p>
          <p className="text-[12px] text-ink-muted">
            {specialty.doctorCount === 0
              ? "No doctors yet"
              : `${specialty.doctorCount} doctor${specialty.doctorCount === 1 ? "" : "s"}`}
          </p>
        </div>
      ),
    },
    {
      key: "keywords",
      header: "Symptom keywords",
      render: (specialty) =>
        specialty.keywords.length === 0 ? (
          // Not an empty cell: this is a real gap with a real consequence, and
          // it is the one thing on this screen an admin is most likely to
          // leave out without noticing.
          <span className="text-[12.5px] text-ink-muted">Not auto-suggested on WhatsApp</span>
        ) : (
          <div className="flex flex-wrap gap-1">
            {specialty.keywords.map((keyword) => (
              <span
                key={keyword}
                className="rounded-full bg-surface-sunken px-2 py-0.5 text-[11.5px] text-ink-soft"
              >
                {keyword}
              </span>
            ))}
          </div>
        ),
    },
    {
      key: "status",
      header: "Status",
      hideBelow: "sm",
      render: (specialty) => <StatusBadge status={specialty.active ? "active" : "inactive"} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      headerClassName: "w-px whitespace-nowrap",
      cellClassName: "w-px whitespace-nowrap",
      render: (specialty) => (
        <div className="flex items-center justify-end gap-1">
          <EditSpecialtyDialog specialty={specialty} />
          {specialty.active ? (
            <ConfirmDialog
              trigger={
                <Button
                  size="sm"
                  variant="ghost"
                  className="size-9 px-0 text-ink-muted hover:bg-danger-soft hover:text-danger"
                  disabled={isPending || activeCount <= 1}
                  aria-label={`Retire ${specialty.name}`}
                  title={activeCount <= 1 ? "At least one specialty has to stay active" : "Retire"}
                >
                  <EyeOff className="size-4" aria-hidden />
                </Button>
              }
              title={`Retire ${specialty.name}?`}
              description={
                specialty.doctorCount > 0
                  ? `Nobody new can pick it. The ${specialty.doctorCount} doctor${specialty.doctorCount === 1 ? "" : "s"} already listed under it keep it, and stay bookable.`
                  : "Nobody new can pick it. Nothing else changes — it isn't deleted, and you can bring it back."
              }
              confirmLabel="Retire"
              confirmVariant="danger"
              onConfirm={() => onToggle(specialty)}
            />
          ) : (
            <Button
              size="sm"
              variant="ghost"
              className="size-9 px-0"
              disabled={isPending}
              onClick={() => onToggle(specialty)}
              aria-label={`Reactivate ${specialty.name}`}
              title="Reactivate"
            >
              <Eye className="size-4" aria-hidden />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <div>
          <h2 className="text-[15px] font-semibold text-ink">Specialties</h2>
          <p className="text-[13px] text-ink-muted">
            What a doctor can list themselves as, and what a patient can filter by on WhatsApp.
          </p>
        </div>
        <AddSpecialtyDialog />
      </div>
      <Table
        columns={columns}
        rows={specialties}
        rowKey={(s) => s.id}
        emptyMessage="No specialties yet — add the first one."
        emptyIcon={Stethoscope}
        bare
      />
    </Card>
  );
}
