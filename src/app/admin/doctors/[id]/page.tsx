import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { getDoctorById } from "@/lib/data/doctors";
import { Card, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import { DoctorActions } from "@/components/admin/DoctorActions";

export const metadata: Metadata = { title: "Doctor — MrDocly Admin" };
export const dynamic = "force-dynamic";

function parseJsonArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-[12.5px] font-semibold text-ink-soft">{label}</p>
      <p className="mt-0.5 text-[14px] text-ink">{value || "—"}</p>
    </div>
  );
}

export default async function DoctorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const doctor = await getDoctorById(id);
  if (!doctor) notFound();

  const languages = parseJsonArray(doctor.languages);

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <Link
        href="/admin/users"
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        Back to User Management
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-semibold text-[1.375rem] text-ink">{doctor.user.name}</h1>
          <p className="text-[13.5px] text-ink-muted">{doctor.user.email}</p>
        </div>
        <StatusBadge status={doctor.verificationStatus} />
      </div>

      <div className="mx-auto max-w-3xl space-y-5">
      {doctor.verificationStatus === "rejected" && doctor.rejectionReason ? (
        <div className="flex gap-3 rounded-2xl border border-danger/20 bg-danger-soft p-4">
          <span className="icon-plate icon-plate-danger size-9 shrink-0">
            <AlertTriangle className="size-[18px]" aria-hidden strokeWidth={2} />
          </span>
          <div>
            <p className="text-[13.5px] font-semibold text-danger">Rejected</p>
            <p className="mt-0.5 text-[13.5px] text-ink-soft">{doctor.rejectionReason}</p>
          </div>
        </div>
      ) : null}

      {doctor.verificationStatus === "pending" ? (
        <Card className="p-4">
          <DoctorActions doctorId={doctor.id} doctorName={doctor.user.name} />
        </Card>
      ) : null}

      <Card>
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-[15px] font-semibold text-ink">Professional details</h2>
        </div>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Specialty" value={doctor.specialty} />
          <Field label="Qualification" value={doctor.qualification} />
          <Field label="Registration number" value={doctor.registrationNumber} />
          <Field label="Years of experience" value={doctor.yearsExperience} />
          <Field label="Clinic" value={doctor.clinicName} />
          <Field label="City" value={doctor.city} />
          <Field label="Consultation fee" value={`₹${doctor.consultationFee}`} />
          <Field label="Languages" value={languages.length ? languages.join(", ") : null} />
        </CardContent>
      </Card>

      {doctor.about ? (
        <Card>
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-[15px] font-semibold text-ink">About</h2>
          </div>
          <CardContent>
            <p className="text-[14px] leading-relaxed text-ink-soft">{doctor.about}</p>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-[15px] font-semibold text-ink">Review history</h2>
        </div>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Applied"
            value={new Date(doctor.createdAt).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          />
          <Field
            label="Last reviewed"
            value={
              doctor.reviewedAt
                ? new Date(doctor.reviewedAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })
                : null
            }
          />
          <Field label="Reviewed by" value={doctor.reviewedBy?.name ?? null} />
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
