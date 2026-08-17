import type { Metadata } from "next";
import { requireDoctorAccount } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { DAYS, normalizeDayAvailability } from "@/lib/validation/profile";
import { getPlatformSettings } from "@/lib/data/settings";
import { bookingDeepLink } from "@/lib/whatsapp-link";
import { ProfileForm } from "./ProfileForm";
import { BookingQrCard } from "./BookingQrCard";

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

  const [doctor, settings] = await Promise.all([
    db.doctor.findUniqueOrThrow({ where: { id: user.doctorId }, include: { user: true } }),
    getPlatformSettings(),
  ]);

  const bookingLink = bookingDeepLink({
    bookingWhatsapp: settings.bookingWhatsapp,
    doctorName: doctor.user.name,
    doctorId: doctor.id,
  });

  const languages = parseJson<string[]>(doctor.languages, []);
  const availabilityRaw = parseJson<Record<string, unknown>>(doctor.availability, {});
  const availability = Object.fromEntries(DAYS.map((d) => [d, normalizeDayAvailability(availabilityRaw[d])]));

  return (
    <div className="mx-auto max-w-8xl">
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

      {/* Below the form, not inside it: nothing here is an editable field, and
          ProfileForm's dirty/save state has no business tracking it. */}
      {/* Same grid shape as ProfileForm's own, so this lands under its main
          column rather than spanning the sidebar too. */}
      <div className="mt-5 lg:grid lg:grid-cols-[1fr_21rem] lg:items-start lg:gap-6">
        <BookingQrCard link={bookingLink} doctorName={doctor.user.name} />
      </div>
    </div>
  );
}
