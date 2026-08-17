import { ArrowRight, Check, X } from "lucide-react";
import { problem } from "@/data/content.js";
import { WhatsAppGlyph } from "@/components/layout/WhatsAppGlyph.jsx";
import { Reveal } from "@/components/ui/Reveal.jsx";

/**
 * Problem — before/after, side by side.
 *
 * Naming the pain and the fix in the same breath, rather than either one
 * alone: an all-red list reads as a website complaining, and an all-green
 * one reads as a claim with nothing to measure it against. Seeing both at
 * once is what makes "fixed" mean something.
 */
export function Problem() {
  return (
    <section id="problem" className="section pt-0 lg:pt-0">
      <div className="container-page">
        <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-4">
          <Reveal className="card overflow-hidden border-danger/12 bg-danger-soft/45 p-6 sm:p-8">
            <p className="inline-flex rounded-md bg-white px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-danger">
              {problem.before.label}
            </p>
            <div className="mt-4 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-display whitespace-pre-line text-[1.25rem] leading-snug text-ink sm:text-[1.375rem]">
                  {problem.before.heading}
                </h3>
                <ul className="mt-5 space-y-2.5">
                  {problem.before.items.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-[13.5px] text-ink-soft">
                      <X aria-hidden className="mt-[3px] size-3.5 shrink-0 text-danger" strokeWidth={3.2} />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <FrustratedDesk />
            </div>
          </Reveal>

          <div aria-hidden className="hidden items-center justify-center lg:flex">
            <span className="grid size-11 place-items-center rounded-full border border-brand/25 bg-surface text-brand shadow-[var(--edge-light),var(--shadow-xs)]">
              <ArrowRight className="size-5" strokeWidth={2.2} />
            </span>
          </div>

          <Reveal delay={100} className="card overflow-hidden border-success/12 bg-success-soft/45 p-6 sm:p-8">
            <p className="inline-flex rounded-md bg-white px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-brand">
              {problem.after.label}
            </p>
            <div className="mt-4 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-display whitespace-pre-line text-[1.25rem] leading-snug text-ink sm:text-[1.375rem]">
                  {problem.after.heading}
                </h3>
                <ul className="mt-5 space-y-2.5">
                  {problem.after.items.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-[13.5px] text-ink-soft">
                      <span className="mt-[2px] grid size-4 shrink-0 place-items-center rounded-full bg-brand text-white">
                        <Check aria-hidden className="size-2.5" strokeWidth={3.4} />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <CalmDesk />
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------
   The two spot illustrations.

   Drawn here as inline line art rather than shipped as image files: the
   design's own illustrations were not supplied as assets, and a single-hue
   line drawing that inherits `currentColor` matches both cards' palettes
   exactly and stays crisp at any density, which a re-traced raster would
   not. Same construction on both sides — a seated figure at a laptop — so
   the pair reads as one before/after, not two unrelated drawings.
   ------------------------------------------------------------------------- */

function FrustratedDesk() {
  return (
    <svg
      viewBox="0 0 160 120"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="hidden h-28 w-36 shrink-0 text-danger/85 sm:block"
    >
      {/* Desk line */}
      <path d="M6 112h148" />
      {/* Laptop */}
      <path d="M74 112h74l-8-30H82z" />
      <path d="M86 86h50l5 20H81z" />
      {/* Torso and arms */}
      <path d="M30 112V96a20 20 0 0 1 20-20h10a20 20 0 0 1 20 20v16" />
      <path d="M50 76v14M40 78l-8 22M70 78l6 14" />
      {/* Head, hair, phone at the ear */}
      <circle cx="55" cy="54" r="16" />
      <path d="M39 50c2-12 10-18 16-18s15 5 16 17" />
      <rect x="66" y="46" width="9" height="16" rx="2" />
      {/* Frustration marks */}
      <path d="M28 34c-2-3-2-6 0-9M22 40c-4-5-4-11 0-16" />
      {/* Rising-cost speech bubble */}
      <path d="M112 26h34a5 5 0 0 1 5 5v22a5 5 0 0 1-5 5h-22l-8 8v-8h-4a5 5 0 0 1-5-5V31a5 5 0 0 1 5-5Z" />
      <path d="M120 48l7-9 6 6 9-13" />
      <path d="M136 32h6v6" />
    </svg>
  );
}

function CalmDesk() {
  return (
    <div aria-hidden className="hidden shrink-0 items-start gap-2 sm:flex">
      <svg
        viewBox="0 0 130 120"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-28 w-28 text-brand/85"
      >
        {/* Desk line */}
        <path d="M4 112h122" />
        {/* Laptop */}
        <path d="M56 112h64l-7-28H63z" />
        <path d="M66 88h44l4 18H63z" />
        <circle cx="88" cy="97" r="4" />
        {/* Chair back */}
        <path d="M10 112V86a8 8 0 0 1 8-8h6" />
        {/* Torso and arms */}
        <path d="M22 112V96a18 18 0 0 1 18-18h8a18 18 0 0 1 18 18v16" />
        <path d="M32 82l-4 20M58 82l4 12" />
        {/* Head and tied-back hair */}
        <circle cx="45" cy="56" r="15" />
        <path d="M30 54c1-13 9-18 15-18s14 5 15 16" />
        <path d="M60 56c6 2 8 8 6 14" />
      </svg>

      <div className="flex flex-col gap-1.5 pt-2 text-brand/85">
        <svg
          viewBox="0 0 40 40"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-9"
        >
          <rect x="4" y="8" width="32" height="28" rx="4" />
          <path d="M4 17h32M13 4v7M27 4v7" />
          <path d="M12 24h4M20 24h4M28 24h0M12 30h4M20 30h4" />
        </svg>
        <span className="grid size-9 place-items-center rounded-lg border-2 border-current">
          <WhatsAppGlyph className="size-5" />
        </span>
      </div>
    </div>
  );
}
