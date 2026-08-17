import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Clock, AlertTriangle } from "lucide-react";
import { requireDoctorAccount } from "@/lib/auth/guards";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/Button";
import { LogoutButton } from "@/components/LogoutButton";

export const metadata: Metadata = { title: "Verification pending — MrDocly" };
export const dynamic = "force-dynamic";

export default async function PendingVerificationPage() {
  const user = await requireDoctorAccount();
  if (user.verificationStatus === "verified") redirect("/dashboard");

  const isRejected = user.verificationStatus === "rejected";

  // The reason isn't on the session — it changes whenever an admin reviews,
  // and a stale copy in a cookie would tell a doctor to fix something that
  // was already re-reviewed. One query, on a page that's force-dynamic anyway.
  const doctor = isRejected
    ? await db.doctor.findUnique({
        where: { id: user.doctorId },
        select: { rejectionReason: true, reviewedAt: true },
      })
    : null;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-6 py-12">
      <div className="w-full max-w-md text-center">
        <div className="mb-8 flex justify-center">
          <Image src="/brand/mrdocly-logo.svg" alt="MrDocly" width={160} height={42} priority />
        </div>

        <div className="card p-8 shadow-[var(--edge-light),var(--shadow-soft)]">
          {/* A clock says "wait"; a rejection is not a wait, it's something
              the doctor has to act on. Different state, different signal. */}
          <span
            className={`mx-auto grid size-14 place-items-center rounded-full ${
              isRejected ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning"
            }`}
          >
            {isRejected ? (
              <AlertTriangle className="size-6" aria-hidden />
            ) : (
              <Clock className="size-6" aria-hidden />
            )}
          </span>

          <h1 className="mt-4 font-semibold text-[1.25rem] text-ink">
            {isRejected ? "Verification needs attention" : "Your profile is under review"}
          </h1>

          <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
            {isRejected
              ? "We couldn't verify your registration details. Here's what our team found:"
              : "Our team checks your registration number before your dashboard unlocks — usually within one business day. You'll see everything the moment you're verified."}
          </p>

          {/* The whole point of the rejection flow: an admin typed a specific
              reason, and a doctor who can't see it has nothing to act on. */}
          {isRejected && doctor?.rejectionReason ? (
            <div className="mt-4 rounded-xl border border-danger/20 bg-danger-soft/60 px-4 py-3 text-left">
              <p className="text-[11px] font-bold uppercase tracking-wide text-danger">Reason</p>
              <p className="mt-1 whitespace-pre-line text-[13.5px] leading-relaxed text-ink-soft">
                {doctor.rejectionReason}
              </p>
              {doctor.reviewedAt ? (
                <p className="mt-2 text-[12px] text-ink-muted">
                  Reviewed {new Date(doctor.reviewedAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              ) : null}
            </div>
          ) : null}

          {isRejected ? (
            <p className="mt-4 text-[13.5px] leading-relaxed text-ink-soft">
              Correct it on your profile and we&apos;ll take another look.
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {/* requireDoctorAccount lets an unverified doctor onto their own
                profile, which is the only screen that can clear a rejection —
                so it's the action, not an aside. */}
            {isRejected ? (
              <Button asChild size="sm">
                <Link href="/dashboard/profile">Update my profile</Link>
              </Button>
            ) : null}
            <LogoutButton />
          </div>
        </div>
      </div>
    </main>
  );
}
