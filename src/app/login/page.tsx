import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  Mail,
  MessageCircle,
  ListOrdered,
  Stethoscope,
  BellRing,
  ShieldCheck,
} from "lucide-react";
import { getPlatformSettings } from "@/lib/data/settings";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in — MrDocly" };
export const dynamic = "force-dynamic";

/**
 * Each line maps to something this codebase actually ships — respectively
 * the WhatsApp Flow + PhonePe payment path, the token queue actions, the
 * consultation editor, and reminders/review requests.
 */
const CAPABILITIES = [
  {
    icon: MessageCircle,
    title: "Booking & payment on WhatsApp",
    description: "Patients book, reschedule, cancel, and pay your fee in chat.",
  },
  {
    icon: ListOrdered,
    title: "Live token queue",
    description: "Call the next patient, move one up, or skip — in real time.",
  },
  {
    icon: Stethoscope,
    title: "Consultations & prescriptions",
    description: "SOAP notes, prescriptions, and the full visit history.",
  },
  {
    icon: BellRing,
    title: "Reminders & patient reviews",
    description: "Automatic reminders, then a review request after the visit.",
  },
] as const;

export default async function LoginPage() {
  const settings = await getPlatformSettings();
  const whatsappHref = `https://wa.me/${settings.supportWhatsapp.replace(/\D/g, "")}`;

  return (
    // Critical layout uses core utilities only (`grid`, `lg:grid-cols-2`).
    // Everything bespoke is inline `style` — Turbopack's dev CSS cache has
    // silently dropped newly-introduced utility classes before, and that must
    // never be able to collapse the split.
    <main
      className="grid min-h-dvh lg:grid-cols-2"
      style={{ backgroundImage: "linear-gradient(150deg, #f0faf6 0%, #e6f5f1 55%, #eef8fa 100%)" }}
    >
      {/* ---------------- Welcome half ---------------- */}
      <aside className="relative hidden flex-col justify-center overflow-hidden px-12 py-14 lg:flex xl:px-16">
        {/* Soft shapes + medical motifs, all decorative. */}
        <div
          aria-hidden
          className="pointer-events-none absolute -left-24 -top-28 size-[28rem] rounded-full"
          style={{ background: "radial-gradient(circle, rgb(20 184 166 / 0.16) 0%, transparent 68%)" }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute right-[-6rem] top-1/4 size-[24rem] rounded-full"
          style={{ background: "radial-gradient(circle, rgb(15 118 110 / 0.10) 0%, transparent 70%)" }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute right-[14%] top-[12%] size-40"
          style={{
            backgroundImage: "radial-gradient(circle at 1px 1px, rgb(15 118 110 / 0.28) 2px, transparent 0)",
            backgroundSize: "26px 26px",
          }}
        />
        <svg
          aria-hidden
          viewBox="0 0 220 60"
          className="pointer-events-none absolute bottom-[8%] left-6 h-16 w-56"
          style={{ opacity: 0.3 }}
        >
          <path
            d="M0 30 H52 L62 12 L74 48 L86 22 L96 30 H220"
            fill="none"
            stroke="var(--brand)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {/* Extracted from the approved mockup and keyed off its mint
            background (see public/brand/doctor-illustration.png). Purely
            decorative, so `alt=""` — the panel's text already carries the
            meaning. Sits behind the content column. */}
        <Image
          src="/brand/doctor-illustration.png"
          alt=""
          width={750}
          height={644}
          priority
          aria-hidden
          className="pointer-events-none absolute bottom-0 right-0 z-0 w-[17rem] select-none xl:w-[21rem]"
        />

        <div className="relative z-10 w-full max-w-sm">
          <Link href="/" className="flex w-fit">
            <Image src="/brand/mrdocly-logo.svg" alt="MrDocly" width={150} height={40} priority />
          </Link>

          <div className="mt-9">
            <p
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-bold uppercase tracking-[0.14em] text-brand"
              style={{ backgroundColor: "var(--brand-soft)" }}
            >
              Welcome back <span aria-hidden>👋</span>
            </p>
          </div>

          <h2 className="mt-4 flex items-center gap-3 text-[2.5rem] font-bold leading-[1.05] tracking-tight text-ink">
            Hello, doctor
            <Stethoscope className="size-8 shrink-0 text-brand" aria-hidden strokeWidth={2} />
          </h2>
          <p className="mt-3 max-w-sm text-[14px] leading-relaxed text-ink-soft">
            Your patients are already booking on WhatsApp. Sign in to see who&apos;s next.
          </p>

          <ul className="mt-8 space-y-2.5">
            {CAPABILITIES.map((item) => (
              <li
                key={item.title}
                className="flex items-start gap-3.5 rounded-2xl border border-border bg-surface p-3.5"
                style={{ boxShadow: "var(--edge-light), 0 8px 20px -14px rgb(19 26 54 / 0.30)" }}
              >
                <span
                  className="grid size-10 shrink-0 place-items-center rounded-full"
                  style={{ backgroundColor: "var(--brand-soft)", color: "var(--brand)" }}
                >
                  <item.icon className="size-[18px]" aria-hidden strokeWidth={2} />
                </span>
                <div>
                  <p className="text-[13px] font-bold text-ink">{item.title}</p>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-muted">{item.description}</p>
                </div>
              </li>
            ))}
          </ul>

        </div>
      </aside>

      {/* ---------------- Form half ---------------- */}
      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div
          className="w-full max-w-md rounded-[1.75rem] bg-surface px-7 py-10 sm:px-10"
          style={{ boxShadow: "var(--edge-light), 0 30px 60px -28px rgb(19 26 54 / 0.34)" }}
        >
          <Link href="/" className="mb-6 flex justify-center lg:hidden">
            <Image src="/brand/mrdocly-logo.svg" alt="MrDocly" width={140} height={37} priority />
          </Link>

          <div className="flex justify-center">
            <span
              className="grid size-14 place-items-center rounded-full"
              style={{
                backgroundImage: "linear-gradient(160deg, var(--brand-soft) 0%, var(--brand-soft-strong) 100%)",
                color: "var(--brand)",
              }}
            >
              <ShieldCheck className="size-7" aria-hidden strokeWidth={2} />
            </span>
          </div>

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
        </div>
      </div>
    </main>
  );
}
