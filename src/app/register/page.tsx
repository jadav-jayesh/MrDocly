import type { Metadata } from "next";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { AuthSplit, AuthBadge } from "@/components/auth/AuthSplit";
import { RegisterForm } from "./RegisterForm";

export const metadata: Metadata = { title: "Create your doctor account — MrDocly" };

export default function RegisterPage() {
  return (
    <AuthSplit
      pill={
        <>
          Join MrDocly <span aria-hidden>✨</span>
        </>
      }
      // No trailing icon here, unlike login: this heading wraps to two lines,
      // and a flex sibling then centres itself against the whole block rather
      // than sitting after the last word — it reads as floating loose.
      heading="Start taking bookings"
      subheading="Set up your practice once. Patients book, reschedule, and pay you on WhatsApp from then on."
      // Ten fields rather than two, several of them side by side — max-w-md
      // would force every pair onto its own line.
      cardWidthClass="max-w-xl"
    >
      <AuthBadge icon={UserPlus} />

      <h1 className="mt-4 text-center text-[1.5rem] font-bold leading-tight tracking-tight text-ink">
        Create your <span className="text-brand">doctor account</span>
      </h1>
      <p className="mt-1.5 text-center text-[13px] leading-relaxed text-ink-soft">
        An admin verifies your registration details before your profile goes live to patients.
      </p>

      <div className="mt-7">
        <RegisterForm />
      </div>

      <div
        className="mt-5 rounded-2xl border border-border px-4 py-3.5 text-center text-[12.5px]"
        style={{ backgroundColor: "var(--surface-sunken)" }}
      >
        <p className="text-ink-muted">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-brand hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthSplit>
  );
}
