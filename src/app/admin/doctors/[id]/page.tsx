import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { getDoctorById } from "@/lib/data/doctors";
import { getPlatformSettings } from "@/lib/data/settings";
import { getActiveSpecialtyNames } from "@/lib/data/specialties";
import { DAYS, normalizeDayAvailability } from "@/lib/validation/profile";
import { adminUpdateDoctorProfileAction } from "@/lib/actions/doctors";
import { adminUpdateDoctorPhotoAction } from "@/lib/actions/photo";
import { Card, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import { DoctorActions } from "@/components/admin/DoctorActions";
import { ProfileForm } from "@/app/dashboard/profile/ProfileForm";
import { DoctorCommissionCard } from "@/components/admin/DoctorCommissionCard";

export const metadata: Metadata = { title: "Doctor — MrDocly Admin" };
export const dynamic = "force-dynamic";

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Everything on this page that isn't the profile form has to line up with it,
 * and the form lays itself out as `1fr` + a 21rem sidebar across the full
 * container. Matching that grid — with an empty second column — is what makes
 * these cards the same width as the ones above them, instead of the narrower,
 * separately-centered `max-w-3xl` column they used to sit in.
 */
function FormColumn({ children }: { children: React.ReactNode }) {
  return (
    <div className="lg:grid lg:grid-cols-[1fr_21rem] lg:gap-6">
      <div className="space-y-5">{children}</div>
    </div>
  );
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
  const [doctor, settings, specialties] = await Promise.all([getDoctorById(id), getPlatformSettings(), getActiveSpecialtyNames()]);
  if (!doctor) notFound();

  const languages = parseJson<string[]>(doctor.languages, []);
  const availabilityRaw = parseJson<Record<string, unknown>>(doctor.availability, {});
  const availability = Object.fromEntries(DAYS.map((d) => [d, normalizeDayAvailability(availabilityRaw[d])]));

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <Link
        href="/admin/users"
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        Back to Doctor Management
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-semibold text-[1.375rem] text-ink">{doctor.user.name}</h1>
          <p className="text-[13.5px] text-ink-muted">{doctor.user.email}</p>
        </div>
        <StatusBadge status={doctor.verificationStatus} />
      </div>

      <FormColumn>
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
      </FormColumn>

      {/* Same editable form the doctor uses on their own profile page —
          lets admin fix a typo'd fee/clinic/hours on the doctor's behalf
          instead of only being able to view and verify/reject. The sign-out
          card stays hidden via variant="admin"; the photo control is shown,
          bound to THIS doctor rather than to the signed-in account. */}
      <ProfileForm
        specialties={specialties}
        variant="admin"
        accountEmail={doctor.user.email}
        onSubmitAction={adminUpdateDoctorProfileAction.bind(null, doctor.id)}
        onPhotoAction={adminUpdateDoctorPhotoAction.bind(null, doctor.id)}
        defaultValues={{
          name: doctor.user.name,
          specialty: doctor.specialty,
          qualification: doctor.qualification,
          registrationNumber: doctor.registrationNumber,
          city: doctor.city,
          clinicName: doctor.clinicName ?? "",
          yearsExperience: doctor.yearsExperience,
          consultationFee: doctor.consultationFee,
          languages,
          about: doctor.about ?? "",
          availability: availability as never,
        }}
        verificationStatus={doctor.verificationStatus}
        rejectionReason={doctor.rejectionReason}
        verifiedAt={doctor.verifiedAt?.toISOString() ?? null}
        createdAt={doctor.createdAt.toISOString()}
        rating={doctor.rating}
        reviewCount={doctor.reviewCount}
        photoUrl={doctor.photoUrl}
      />

      <FormColumn>
        <DoctorCommissionCard
          doctorId={doctor.id}
          commissionPercent={doctor.commissionPercent}
          defaultCommissionPercent={settings.defaultCommissionPercent}
          commissionEnabled={settings.commissionEnabled}
        />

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
      </FormColumn>
    </div>
  );
}
