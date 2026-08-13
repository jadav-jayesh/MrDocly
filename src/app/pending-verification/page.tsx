import type { Metadata } from "next";
import Image from "next/image";
import { Clock } from "lucide-react";
import { requireDoctorAccount } from "@/lib/auth/guards";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/LogoutButton";

export const metadata: Metadata = { title: "Verification pending — MrDocly" };
export const dynamic = "force-dynamic";

export default async function PendingVerificationPage() {
  const user = await requireDoctorAccount();
  if (user.verificationStatus === "verified") redirect("/dashboard");

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-6 py-12">
      <div className="w-full max-w-md text-center">
        <div className="mb-8 flex justify-center">
          <Image src="/brand/mrdocly-logo.svg" alt="MrDocly" width={160} height={42} priority />
        </div>

        <div className="card p-8 shadow-[var(--edge-light),var(--shadow-soft)]">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-warning-soft text-warning">
            <Clock className="size-6" aria-hidden />
          </span>
          <h1 className="mt-4 font-semibold text-[1.25rem] text-ink">
            {user.verificationStatus === "rejected" ? "Verification needs attention" : "Your profile is under review"}
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
            {user.verificationStatus === "rejected"
              ? "We couldn't verify your registration details. Update your profile with correct information and we'll take another look."
              : "Our team checks your registration number before your dashboard unlocks — usually within one business day. You'll see everything the moment you're verified."}
          </p>
          <div className="mt-6 flex justify-center">
            <LogoutButton />
          </div>
        </div>
      </div>
    </main>
  );
}
