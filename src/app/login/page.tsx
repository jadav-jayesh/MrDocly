import type { Metadata } from "next";
import { Mail, MessageCircle, ShieldCheck } from "lucide-react";
import { getPlatformSettings } from "@/lib/data/settings";
import { AuthSplit, AuthBadge } from "@/components/auth/AuthSplit";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in — MrDocly" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const settings = await getPlatformSettings();
  const whatsappHref = `https://wa.me/${settings.supportWhatsapp.replace(/\D/g, "")}`;

  return (
    <AuthSplit
      pill="Welcome back"
      heading={
        <>
          {/* Deliberately NOT the landing hero's line (`hero` in
              landing/src/data/content.js). That page sells the booking to
              patients; this one is the doctor's workspace, so it picks up
              where the booking leaves off. */}
          <span className="block">Everything after</span>
          <span className="block">the booking</span>
          <span className="block">
            happens <span className="text-brand-light">here.</span>
          </span>
        </>
      }
      subheading="WhatsApp takes the booking and the payment. This panel runs the queue, the consultation and what you're owed."
    >
      <AuthBadge icon={ShieldCheck} />

      <h1 className="mt-4 text-center text-[1.5rem] font-bold leading-tight tracking-tight text-ink">
        Sign in to <span className="text-brand">MrDocly</span>
      </h1>
      <p className="mt-1.5 text-center text-[13px] leading-relaxed text-ink-soft">
        One login for the doctor panel and the admin console.
      </p>

      <div className="mt-7">
        <LoginForm />
      </div>

      <div
        className="mt-5 rounded-2xl border border-border px-4 py-3.5 text-center text-[12.5px]"
        style={{ backgroundColor: "var(--surface-sunken)" }}
      >
        <p className="text-ink-muted">Locked out? Contact support —</p>
        <p className="mt-1.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"
          >
            <MessageCircle className="size-3.5" aria-hidden />
            WhatsApp
          </a>
          <a
            href={`mailto:${settings.supportEmail}`}
            className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"
          >
            <Mail className="size-3.5" aria-hidden />
            {settings.supportEmail}
          </a>
        </p>
      </div>
    </AuthSplit>
  );
}
