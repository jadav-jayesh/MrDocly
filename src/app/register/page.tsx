import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { RegisterForm } from "./RegisterForm";

export const metadata: Metadata = { title: "Create your doctor account — MrDocly" };

// Matches /login: never statically cache the auth pages. A prerendered
// /register got a 1-year cache-control, so after a redeploy a doctor's browser
// served the stale HTML with dead JS chunk refs — the submit button silently
// did nothing and no account was created. force-dynamic keeps it fresh.
export const dynamic = "force-dynamic";

export default function RegisterPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-6 py-12">
      <div className="w-full max-w-xl">
        <Link href="/" className="mb-8 flex justify-center">
          <Image src="/brand/mrdocly-logo.svg" alt="MrDocly" width={160} height={42} priority />
        </Link>

        <div className="card p-7 shadow-[var(--edge-light),var(--shadow-soft)] sm:p-8">
          <h1 className="font-semibold text-[1.375rem] text-ink">Create your doctor account</h1>
          <p className="mt-1 text-[13.5px] text-ink-soft">
            Join a verified professional community and let patients reach you on WhatsApp.
          </p>
          <div className="mt-6">
            <RegisterForm />
          </div>
        </div>

        <p className="mt-5 text-center text-[13.5px] text-ink-muted">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-brand hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
