import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { finalCta } from "@/data/content.js";
import { whatsappLink } from "@/lib/config.js";
import { WhatsAppGlyph } from "@/components/layout/WhatsAppGlyph.jsx";
import { Reveal } from "@/components/ui/Reveal.jsx";

/**
 * The closing ask.
 *
 * One solid green band, per the design — the only full-saturation surface
 * on the page, and the last thing above the footer, so the page ends on the
 * single loudest thing on it. Both actions live here: the patient's
 * (WhatsApp) and the clinic's (register), side by side rather than in a
 * hierarchy, because the page has spent its whole length addressing both
 * audiences equally and picking a winner in the final line would undo that.
 *
 * The design has no lead-capture form in this position, so there isn't one —
 * see the note in the session report about `lib/api.js` and the server's
 * lead endpoint, which this removal leaves without a caller on the client.
 *
 * Focus rings are forced to white inside the band. The global ring is brand
 * green, which on brand green is invisible — a keyboard user would lose the
 * cursor on the two most important buttons of the page.
 */
export function FinalCta() {
  return (
    <section id="get-started" className="section pt-0 lg:pt-0">
      <div className="container-page">
        <Reveal className="relative overflow-hidden rounded-[var(--radius-panel)] bg-brand px-6 py-9 shadow-[var(--edge-light-strong),var(--shadow-brand)] sm:px-9 lg:px-12 lg:py-11 [&_a:focus-visible]:outline-white">
          {/* Depth, so the band reads as a lit surface rather than a flat
              green rectangle. Both washes are decorative and sit behind. */}
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            <span className="absolute -left-24 -top-32 size-80 rounded-full bg-white/10 blur-[64px]" />
            <span className="absolute -bottom-28 right-1/3 size-72 rounded-full bg-black/10 blur-[64px]" />
          </div>

          <div className="relative flex flex-col items-center gap-8 text-center lg:flex-row lg:justify-between lg:gap-10 lg:text-left">
            <div className="flex flex-col items-center gap-5 sm:flex-row sm:gap-6 lg:min-w-0">
              <WhatsAppGlyph className="size-14 shrink-0 text-white/90 sm:size-16" />

              <div className="min-w-0">
                <h2 className="font-display whitespace-pre-line text-[1.5rem] text-on-brand sm:text-[1.75rem] lg:text-[1.9375rem]">
                  {finalCta.heading}
                </h2>
                <p className="mt-2 text-[14.5px] leading-relaxed text-white/85">{finalCta.lede}</p>
              </div>
            </div>

            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center lg:shrink-0">
              <a
                href={whatsappLink(finalCta.primaryCta.message)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn bg-surface text-brand shadow-[var(--edge-light),var(--shadow-raised)] hover:bg-white hover:text-brand-hover"
              >
                <WhatsAppGlyph className="size-[18px]" />
                {finalCta.primaryCta.label}
              </a>

              <Link
                to={finalCta.secondaryCta.to}
                className="btn group bg-surface text-brand shadow-[var(--edge-light),var(--shadow-raised)] hover:bg-white hover:text-brand-hover"
              >
                {finalCta.secondaryCta.label}
                <ArrowRight
                  aria-hidden
                  className="size-4 transition-transform duration-200 ease-[var(--ease-swift)] group-hover:translate-x-0.5"
                  strokeWidth={2.4}
                />
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
