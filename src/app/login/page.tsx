import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Mail, MessageCircle } from "lucide-react";
import { getPlatformSettings } from "@/lib/data/settings";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in — MrDocly" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const settings = await getPlatformSettings();
  const whatsappHref = `https://wa.me/${settings.supportWhatsapp.replace(/\D/g, "")}`;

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

        <div className="mt-6 text-center text-[12.5px] text-ink-muted">
          <p>Locked out? Contact support —</p>
          <p className="mt-1 flex items-center justify-center gap-4">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-brand hover:underline"
            >
              <MessageCircle className="size-3.5" aria-hidden />
              WhatsApp
            </a>
            <a
              href={`mailto:${settings.supportEmail}`}
              className="inline-flex items-center gap-1.5 font-medium text-brand hover:underline"
            >
              <Mail className="size-3.5" aria-hidden />
              {settings.supportEmail}
            </a>
          </p>
        </div>
      </div>
    </main>
  );
}
