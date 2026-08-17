import Image from "next/image";
import Link from "next/link";
import { MessageCircle, ListOrdered, Stethoscope, BellRing } from "lucide-react";

/**
 * The signed-out split layout: a welcome panel on the left, a floating card
 * on the right.
 *
 * Shared by /login and /register rather than duplicated. The two pages differ
 * only in the panel's greeting and what goes in the card, so everything else
 * — the gradient, the decorative SVG, the capability list, the mobile logo,
 * the card's shadow and radius — lives here once.
 *
 * Critical layout uses core utilities only (`grid`, `lg:grid-cols-2`).
 * Everything bespoke is inline `style`: Turbopack's dev CSS cache has
 * silently dropped newly-introduced utility classes before, and that must
 * never be able to collapse the split.
 */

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
    <main
      className="grid min-h-dvh lg:grid-cols-2"
      style={{ backgroundImage: "linear-gradient(150deg, #f0faf6 0%, #e6f5f1 55%, #eef8fa 100%)" }}
    >
      {/* ---------------- Welcome half ---------------- */}
      <aside className="relative hidden flex-col justify-center overflow-hidden px-12 py-14 lg:flex xl:px-16">
        {/* The whole decorative layer — stethoscope motif, pulse rings, ECG
            trace, medical glyphs, horizon swells — is one hand-drawn SVG
            (public/brand/login-bg.svg). Scoped to this aside on purpose: the
            form half keeps the plain page gradient so nothing competes with
            the card. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            backgroundImage: "url(/brand/login-bg.svg?v=2)",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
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
              {pill}
            </p>
          </div>

          <h2 className="mt-4 flex items-center gap-3 text-[2.5rem] font-bold leading-[1.05] tracking-tight text-ink">
            {heading}
          </h2>
          <p className="mt-3 max-w-sm text-[14px] leading-relaxed text-ink-soft">{subheading}</p>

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
          className={`w-full ${cardWidthClass} rounded-[1.75rem] bg-surface px-7 py-10 sm:px-10`}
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
