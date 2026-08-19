import Image from "next/image";
import Link from "next/link";
import { CalendarCheck, Users, ShieldCheck, BarChart3, Stethoscope } from "lucide-react";

/**
 * The signed-out split layout: a dark photographic welcome panel on the left,
 * a floating card on a light backdrop on the right.
 *
 * Shared by /login and /register rather than duplicated. The two pages differ
 * only in the panel's greeting and what goes in the card, so everything else
 * — both background plates, the capability list, the mobile logo, the card's
 * shadow and radius — lives here once.
 *
 * Critical layout uses core utilities only (`grid`, `lg:grid-cols-2`).
 * Everything bespoke is inline `style`: Turbopack's dev CSS cache has
 * silently dropped newly-introduced utility classes before, and that must
 * never be able to collapse the split.
 */

/**
 * Each line maps to something this codebase actually ships — respectively
 * the WhatsApp Flow booking/reschedule path, the patient record, the
 * DB-backed session + audit trail, and the earnings/oversight reporting.
 */
const CAPABILITIES = [
  {
    icon: CalendarCheck,
    title: "Smart Appointments",
    description: "Slots, tokens and reschedules — handled in chat before you open the panel.",
  },
  {
    icon: Users,
    title: "Patient Management",
    description: "Every visit, note and prescription for a patient, on one page.",
  },
  {
    icon: ShieldCheck,
    title: "Secure & Private",
    description: "Every session is revocable and every action is audited.",
  },
  {
    icon: BarChart3,
    title: "Insights & Reports",
    description: "See what you earned, what's payable, and what's already paid out.",
  },
] as const;

export function AuthSplit({
  pill,
  heading,
  subheading,
  /** `max-w-md` suits a two-field sign-in; the registration form needs more. */
  cardWidthClass = "max-w-md",
  children,
}: {
  pill: React.ReactNode;
  heading: React.ReactNode;
  subheading: React.ReactNode;
  cardWidthClass?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2" style={{ backgroundColor: "#f7fafb" }}>
      {/* ---------------- Welcome half ---------------- */}
      <aside
        className="relative hidden flex-col justify-center overflow-hidden px-12 py-14 lg:flex xl:px-16"
        style={{ backgroundColor: "#062327" }}
      >
        {/* Photographic plate, served through next/image so the 1.4MB PNG
            reaches the browser as a sized, modern-format file rather than as
            an un-negotiated CSS background. `fill` + object-cover keeps the
            desk and neon sign in frame at every panel height. */}
        <Image
          src="/brand/auth-left.webp"
          alt=""
          fill
          priority
          sizes="50vw"
          className="object-cover"
          // The panel is portrait and the photo is landscape, so `cover` has
          // to drop something: anchor right-of-centre to keep the lit desk,
          // the plant and the neon sign in frame rather than cropping to bare
          // wall.
          style={{ objectPosition: "72% center" }}
          aria-hidden
        />
        {/* Legibility layer: the photo's left third is dark but not uniformly
            so, and white body copy over a photograph needs a floor, not a
            hope. Left-weighted so the neon sign and plant stay visible. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(100deg, rgb(4 26 30 / 0.92) 0%, rgb(4 26 30 / 0.78) 38%, rgb(4 26 30 / 0.28) 72%, rgb(4 26 30 / 0.05) 100%)",
          }}
        />

        <div className="relative z-10 flex h-full w-full max-w-md flex-col">
          <Link href="/" className="flex w-fit flex-col gap-1.5">
            <Image
              src="/brand/mrdocly-logo.svg"
              alt="MrDocly"
              width={150}
              height={40}
              priority
              // The logo artwork is dark-on-light; this panel is the one place
              // in the app that needs it the other way round.
              style={{ filter: "brightness(0) invert(1)" }}
            />
            {/* Names the job that disappears rather than the channel used, and
                deliberately does not overlap the /login headline below it
                ("Everything after the booking happens here") — front desk in
                WhatsApp, everything after it in this panel. */}
            <span className="text-[12.5px] text-white/60">Your front desk, on WhatsApp.</span>
          </Link>

          <div className="mt-auto pt-12">
            <p className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-brand-light">
              {pill}
            </p>
            <span
              aria-hidden
              className="mt-2.5 block h-px w-14"
              style={{ backgroundColor: "var(--brand-light)" }}
            />

            <h2 className="mt-5 flex flex-wrap items-center gap-3 text-[2.35rem] font-bold leading-[1.12] tracking-tight text-white">
              {heading}
            </h2>
            <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-white/70">{subheading}</p>

            <ul className="mt-9 space-y-5">
              {CAPABILITIES.map((item) => (
                <li key={item.title} className="flex items-start gap-4">
                  <span
                    className="grid size-11 shrink-0 place-items-center rounded-2xl"
                    style={{
                      backgroundColor: "rgb(255 255 255 / 0.08)",
                      border: "1px solid rgb(255 255 255 / 0.12)",
                      color: "var(--brand-light)",
                    }}
                  >
                    <item.icon className="size-[19px]" aria-hidden strokeWidth={2} />
                  </span>
                  <div>
                    <p className="text-[13.5px] font-bold text-white">{item.title}</p>
                    <p className="mt-1 max-w-[17rem] text-[12.5px] leading-relaxed text-white/60">
                      {item.description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Deliberately NOT a compliance badge: this product is India-only
              and has no HIPAA obligation or certification, and a claim like
              that on a sign-in page is a claim, not decoration. These three
              are things the code actually does — see the session, audit and
              rate-limit notes in README's security model. */}
          <p
            className="mt-auto flex w-fit items-center gap-2.5 rounded-full px-4 py-2.5 text-[12px] font-medium text-white/75"
            style={{
              backgroundColor: "rgb(255 255 255 / 0.06)",
              border: "1px solid rgb(255 255 255 / 0.12)",
            }}
          >
            <ShieldCheck className="size-4 text-brand-light" aria-hidden strokeWidth={2} />
            Encrypted <span aria-hidden className="text-white/30">·</span> Audited
            <span aria-hidden className="text-white/30">·</span> Revocable sessions
          </p>
        </div>
      </aside>

      {/* ---------------- Form half ---------------- */}
      <div className="relative flex items-center justify-center px-4 py-10 sm:px-8">
        <Image
          src="/brand/auth-right.webp"
          alt=""
          fill
          sizes="50vw"
          className="object-cover"
          aria-hidden
        />
        <div
          className={`relative z-10 w-full ${cardWidthClass} rounded-[1.75rem] bg-surface px-7 py-10 sm:px-10`}
          style={{ boxShadow: "var(--edge-light), 0 30px 60px -28px rgb(19 26 54 / 0.34)" }}
        >
          {/* The left panel carries the logo above `lg`; below it there's no
              panel, so the card has to. */}
          <Link href="/" className="mb-6 flex justify-center lg:hidden">
            <Image src="/brand/mrdocly-logo.svg" alt="MrDocly" width={140} height={37} priority />
          </Link>

          {children}
        </div>
      </div>
    </main>
  );
}

/** The circular gradient badge above each card's title. */
export function AuthBadge({ icon: Icon }: { icon: typeof Stethoscope }) {
  return (
    <div className="flex justify-center">
      <span
        className="grid size-14 place-items-center rounded-full"
        style={{
          backgroundImage: "linear-gradient(160deg, var(--brand-soft) 0%, var(--brand-soft-strong) 100%)",
          color: "var(--brand)",
        }}
      >
        <Icon className="size-7" aria-hidden strokeWidth={2} />
      </span>
    </div>
  );
}
