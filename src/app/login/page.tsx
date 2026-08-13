import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in — MrDocly" };

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-6 py-12">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 flex justify-center">
          <Image src="/brand/mrdocly-logo.svg" alt="MrDocly" width={160} height={42} priority />
        </Link>

        <div className="card p-7 shadow-[var(--edge-light),var(--shadow-soft)]">
          <h1 className="font-semibold text-[1.375rem] text-ink">Sign in to MrDocly</h1>
          <p className="mt-1 text-[13.5px] text-ink-soft">
            One login for the doctor panel and the admin console.
          </p>
          <div className="mt-6">
            <LoginForm />
          </div>
        </div>
      </div>
    </main>
  );
}
