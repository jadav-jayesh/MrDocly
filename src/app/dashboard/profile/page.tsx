import type { Metadata } from "next";
import { requireDoctorAccount } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { DAYS } from "@/lib/validation/profile";
import { ProfileForm } from "./ProfileForm";

export const metadata: Metadata = { title: "Profile — MrDocly" };
export const dynamic = "force-dynamic";

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default async function ProfilePage() {
  const user = await requireDoctorAccount();

  const doctor = await db.doctor.findUniqueOrThrow({
    where: { id: user.doctorId },
    include: { user: true },
  });

  const languages = parseJson<string[]>(doctor.languages, []);
  const availabilityRaw = parseJson<Record<string, { enabled: boolean; start: string; end: string }>>(
    doctor.availability,
    {},
  );
  const availability = Object.fromEntries(
    DAYS.map((d) => [d, availabilityRaw[d] ?? { enabled: false, start: "09:00", end: "17:00" }]),
  );

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-5">
        <h1 className="font-semibold text-[1.375rem] text-ink">Profile</h1>
        <p className="text-[13.5px] text-ink-muted">
          Manage your professional details, fee, and weekly availability.
        </p>
      </div>

      <ProfileForm
        defaultValues={{
          name: doctor.user.name,
          specialty: doctor.specialty as never,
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
    </div>
  );
}
