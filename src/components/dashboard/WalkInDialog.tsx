"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus } from "lucide-react";
import { walkInSchema, type WalkInInput } from "@/lib/validation/appointments";
import { addWalkInAction } from "@/lib/actions/appointments";
import { Dialog, DialogTrigger, DialogContent } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Input, Select, FieldLabel, FieldError } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";

/**
 * Registers a patient who arrived at the clinic without booking. Lands in
 * today's queue at the current time with the next token number — see
 * addWalkInAction for why it isn't capacity-checked and why the cash they
 * pay at the desk stays out of the earnings ledger.
 */
export function WalkInDialog() {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<WalkInInput>({ resolver: zodResolver(walkInSchema) });

  const onSubmit = handleSubmit((data) => {
    startTransition(async () => {
      const result = await addWalkInAction(data);
      if (result.success) {
        push({ title: "Walk-in added to today's queue", variant: "success" });
        setOpen(false);
        reset();
      } else {
        push({ title: "Couldn't add the walk-in", description: result.error, variant: "error" });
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
        <Button size="sm">
          <UserPlus className="size-3.5" aria-hidden />
          Add walk-in
        </Button>
      </DialogTrigger>
      <DialogContent
        title="Add a walk-in patient"
        description="For someone who came to the clinic without booking. They join today's queue at the current time."
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <FieldLabel htmlFor="walkInName" required>Patient name</FieldLabel>
            <Input id="walkInName" autoComplete="off" aria-invalid={!!errors.patientName} {...register("patientName")} />
            <FieldError>{errors.patientName?.message}</FieldError>
          </div>

          <div>
            <FieldLabel htmlFor="walkInPhone" required>Phone number</FieldLabel>
            <Input
              id="walkInPhone"
              type="tel"
              inputMode="tel"
              placeholder="98765 43210"
              autoComplete="off"
              aria-invalid={!!errors.patientPhone}
              {...register("patientPhone")}
            />
            {/* Said out loud, because it is the one field the desk will want
                to skip: the number is how this visit joins the same patient's
                history as their WhatsApp bookings. */}
            <p className="mt-1 text-[12px] text-ink-muted">
              Links this visit to the patient&apos;s history and any WhatsApp bookings.
            </p>
            <FieldError>{errors.patientPhone?.message}</FieldError>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="walkInAge">Age</FieldLabel>
              <Input id="walkInAge" type="number" min={0} max={120} aria-invalid={!!errors.patientAge} {...register("patientAge")} />
              <FieldError>{errors.patientAge?.message}</FieldError>
            </div>
            <div>
              <FieldLabel htmlFor="walkInGender">Gender</FieldLabel>
              <Select id="walkInGender" defaultValue="" {...register("patientGender")}>
                <option value="">Not stated</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </Select>
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="walkInComplaint">Chief complaint</FieldLabel>
            <Input
              id="walkInComplaint"
              placeholder="What brought them in"
              aria-invalid={!!errors.chiefComplaint}
              {...register("chiefComplaint")}
            />
            <FieldError>{errors.chiefComplaint?.message}</FieldError>
          </div>

          <div className="flex justify-end gap-2.5">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Adding…" : "Add to queue"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
