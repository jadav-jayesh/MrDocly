import { ArrowRight, CircleCheck } from "lucide-react";
import { WhatsAppDemo } from "@/components/visuals/WhatsAppDemo.jsx";
import { QrPanel } from "@/components/visuals/QrPanel.jsx";
import { WhatsAppGlyph } from "@/components/layout/WhatsAppGlyph.jsx";
import { hero } from "@/data/content.js";
import { whatsappLink } from "@/lib/config.js";
import { Icon } from "@/components/ui/Icon.jsx";
import { Reveal } from "@/components/ui/Reveal.jsx";

/**
 * Hero.
 *
 * Two columns from `lg` up — the pitch on the left, the product itself on
 * the right — and stacked below it. Three decisions worth keeping:
 *
 * 1. The demo IS the explanation. This product is a conversation; a
 *    screenshot of a dashboard would describe the least interesting half.
 * 2. The ask sits with the message, above the demo — someone convinced by
 *    the first sentence should not have to scroll past the demo to find the
 *    button.
 * 3. The QR panel is a real second entry path, not decoration: it encodes
 *    the same `wa.me` deep link the button opens, for a visitor reading on a
 *    laptop with their phone in a pocket.
 */
export function Hero() {
  return (
    <section id="top" className="relative overflow-hidden pt-16 lg:pt-[4.5rem]">
      <HeroBackdrop />

      <div className="container-page relative pt-12 pb-28 lg:pt-16 lg:pb-36">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10 xl:gap-16">
          <div className="min-w-0 text-center lg:text-left">
            <Reveal>
              <p className="inline-flex items-center gap-2 rounded-full bg-brand-light/70 px-3.5 py-1.5 text-[13px] font-semibold text-ink">
                <CircleCheck
                  aria-hidden
                  className="size-4 shrink-0 fill-brand text-white"
                  strokeWidth={2.4}
                />
                {hero.eyebrow}
              </p>

              <h1 className="font-display mt-6 text-[clamp(2.25rem,1.45rem+3.1vw,3.75rem)] text-ink">
                <span className="block">{hero.headingLine1}</span>
                <span className="block">{hero.headingLine2}</span>
                <span className="block text-brand">{hero.headingAccent}</span>
              </h1>

              <p className="mx-auto mt-6 max-w-[54ch] text-[1.0625rem] leading-[1.7] text-ink-soft lg:mx-0">
                {hero.lede}
              </p>

              <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
                <a
                  // Marks this as the page's primary CTA. MobileCtaBar watches
                  // for it and keeps the sticky bottom bar hidden while it is
                  // on screen, so the same button never appears twice.
                  data-primary-cta
                  href={whatsappLink(hero.primaryCta.message)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-whatsapp h-[3.25rem] w-full rounded-2xl px-7 text-[1rem] sm:w-auto"
                >
                  <WhatsAppGlyph className="size-5" />
                  {hero.primaryCta.label}
                </a>
                <a
                  href={hero.secondaryCta.href}
                  className="btn btn-secondary h-[3.25rem] w-full gap-3 rounded-2xl px-7 text-[1rem] sm:w-auto"
                >
                  {hero.secondaryCta.label}
                  <ArrowRight aria-hidden className="size-[18px]" strokeWidth={2.2} />
                </a>
              </div>

              <ul className="mt-9 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 lg:justify-start">
                {hero.assurances.map((item) => (
                  <li
                    key={item.label}
                    className="flex items-center gap-2 text-[13px] font-medium text-ink-soft"
                  >
                    <Icon name={item.icon} className="size-4 shrink-0 text-brand" strokeWidth={2} />
                    {item.label}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>

          <Reveal
            delay={120}
            className="flex min-w-0 flex-col items-center gap-8 sm:flex-row sm:items-start sm:justify-center lg:gap-6 xl:gap-10"
          >
            <WhatsAppDemo />
            <QrPanel />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/**
 * The hero's artwork: two soft green washes on the right, a faint dot field
 * on the left, and a hairline pulse trace at the bottom right. All of it is
 * pale and pushed to the edges — a photograph behind this much text reads as
 * noise no matter how it is tuned, and the design does not use one.
 */
function HeroBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <span className="glow glow-accent absolute -right-24 -top-16 size-[34rem] opacity-40" />
      <span className="glow glow-brand absolute -left-40 bottom-0 size-[26rem] opacity-[0.18]" />
      <DotField className="absolute left-0 top-1/2 hidden h-28 w-24 -translate-y-1/2 text-brand/25 lg:block" />
      <svg
        viewBox="0 0 240 40"
        fill="none"
        className="absolute bottom-16 right-10 hidden h-10 w-60 text-brand/35 xl:block"
      >
        <path
          d="M0 20h96l6-14 8 28 7-21 6 10 5-5 6 2h100"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

function DotField({ className }) {
  return (
    <svg viewBox="0 0 60 70" className={className} fill="currentColor">
      {Array.from({ length: 7 }, (_, row) =>
        Array.from({ length: 6 }, (_, col) => (
          <circle key={`${row}-${col}`} cx={col * 10 + 3} cy={row * 10 + 3} r="1.6" />
        )),
      )}
    </svg>
  );
}
