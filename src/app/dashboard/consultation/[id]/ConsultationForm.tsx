"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2, Sparkles, Stethoscope, FileText, Pill } from "lucide-react";
import type { Appointment, Consultation } from "@prisma/client";
import { consultationSchema, type ConsultationInput } from "@/lib/validation/consultation";
import { saveConsultationDraftAction, completeConsultationAction } from "@/lib/actions/consultations";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, Textarea, FieldLabel } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { SectionHeader } from "@/app/dashboard/profile/ProfileForm";

function safeParsePrescription(raw: string): ConsultationInput["prescription"] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function ConsultationForm({
  appointment,
  consultation,
}: {
  appointment: Appointment;
  consultation: Consultation;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const { register, control, handleSubmit, getValues } = useForm<ConsultationInput>({
    resolver: zodResolver(consultationSchema),
    defaultValues: {
      subjective: consultation.subjective ?? "",
      objective: consultation.objective ?? "",
      assessment: consultation.assessment ?? "",
      plan: consultation.plan ?? "",
      doctorNotes: consultation.doctorNotes ?? "",
      consultationSummary: consultation.consultationSummary ?? "",
      prescription: safeParsePrescription(consultation.prescription),
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: "prescription" });

  const onSaveDraft = () => {
    startTransition(async () => {
      const result = await saveConsultationDraftAction(appointment.id, getValues());
      if (result.success) push({ title: "Draft saved", variant: "success" });
      else push({ title: "Couldn't save", description: result.error, variant: "error" });
    });
  };

  const onComplete = handleSubmit((data) => {
    if (!confirm("Complete this consultation?")) return;
    startTransition(async () => {
      const result = await completeConsultationAction(appointment.id, data);
      if (result.success) {
        push({ title: "Consultation completed", variant: "success" });
        router.push("/dashboard/queue");
      } else {
        push({ title: "Couldn't complete", description: result.error, variant: "error" });
      }
    });
  });

  return (
    <form className="mx-auto max-w-8xl space-y-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-semibold text-[1.375rem] text-ink">{appointment.patientName}</h1>
          <p className="text-[13.5px] text-ink-muted">
            Token #{appointment.tokenNumber} · {appointment.chiefComplaint ?? "No chief complaint on file"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" disabled={isPending} onClick={onSaveDraft}>
            Save Draft
          </Button>
          <Button type="button" disabled={isPending} onClick={onComplete}>
            Complete Consultation
          </Button>
        </div>
      </div>

      <div className="lg:grid lg:grid-cols-[1fr_22rem] lg:gap-6">
        <div className="space-y-5">
          <Card>
            <SectionHeader icon={Stethoscope} plate="icon-plate-brand" title="SOAP Notes" />
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="subjective">Subjective</FieldLabel>
                <Textarea id="subjective" placeholder="What the patient reports…" {...register("subjective")} />
              </div>
              <div>
                <FieldLabel htmlFor="objective">Objective</FieldLabel>
                <Textarea id="objective" placeholder="Exam findings, vitals…" {...register("objective")} />
              </div>
              <div>
                <FieldLabel htmlFor="assessment">Assessment</FieldLabel>
                <Textarea id="assessment" placeholder="Diagnosis / clinical impression…" {...register("assessment")} />
              </div>
              <div>
                <FieldLabel htmlFor="plan">Plan</FieldLabel>
                <Textarea id="plan" placeholder="Treatment plan, follow-up…" {...register("plan")} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <SectionHeader icon={FileText} plate="icon-plate-accent" title="Doctor Notes" />
            <CardContent>
              <Textarea {...register("doctorNotes")} placeholder="Anything else worth recording…" />
            </CardContent>
          </Card>

          <Card>
            <SectionHeader
              icon={Pill}
              plate="icon-plate-warning"
              title="Prescription Draft"
              action={
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => append({ drug: "", dosage: "", frequency: "", durationDays: 5, notes: "" })}
                >
                  <Plus className="size-3.5" aria-hidden />
                  Add Medication
                </Button>
              }
            />
            <CardContent className="space-y-3">
              {fields.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-6 text-center">
                  <span className="icon-plate icon-plate-warning size-11">
                    <Pill className="size-5" aria-hidden strokeWidth={2} />
                  </span>
                  <p className="text-[13.5px] text-ink-muted">No medications added yet.</p>
                </div>
              ) : (
                fields.map((field, index) => (
                  <div key={field.id} className="grid gap-2 rounded-xl border border-border p-3 sm:grid-cols-[1.4fr_1fr_1fr_0.7fr_1.2fr_auto]">
                    <Input placeholder="Drug" {...register(`prescription.${index}.drug`)} />
                    <Input placeholder="Dosage" {...register(`prescription.${index}.dosage`)} />
                    <Input placeholder="Frequency" {...register(`prescription.${index}.frequency`)} />
                    <Input type="number" placeholder="Days" {...register(`prescription.${index}.durationDays`)} />
                    <Input placeholder="Notes" {...register(`prescription.${index}.notes`)} />
                    <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)} aria-label="Remove medication">
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <div className="mt-5 lg:mt-0 lg:sticky lg:top-6 lg:self-start">
          <Card>
            <SectionHeader icon={Sparkles} plate="icon-plate-brand" title="Consultation Summary" />
            <CardContent>
              <Textarea
                {...register("consultationSummary")}
                placeholder="A short summary of the visit, for the patient's record…"
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </form>
  );
}
