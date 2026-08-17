import { MapPin, Building2 } from "lucide-react";
import { coverage } from "@/data/content.js";
import { Reveal } from "@/components/ui/Reveal.jsx";
import { SectionHeading } from "@/components/ui/SectionHeading.jsx";

/**
 * The per-city landmark PNGs the original design used were never shipped with
 * this branch (`public/images/coverage/*` is absent), so the cards rendered
 * blank. Until real landmark art exists, each city gets a consistent building
 * glyph in a soft tile — themeable, retina-crisp, and clearly intentional
 * rather than a broken <img>. Swap back to per-city art here if it lands.
 */

/**
 * Coverage.
 *
 * One real city, named plainly, rather than a vague "expanding soon" — and
 * the specific next cities, rather than a map graphic implying nationwide
 * reach this product does not have yet. A visitor outside Gujarat learns in
 * one glance whether this is for them.
 *
 * The asymmetry is the point and comes from the design: Nadiad gets a card
 * of its own at full size because it is the only claim on this section that
 * is true today, and the five coming-soon cities share one recessed panel
 * at a smaller scale. Nothing in that panel competes with the live card.
 */
export function Coverage() {
  return (
    <section id="coverage" className="section pt-0 lg:pt-0">
      <div className="container-page relative">
        {/* The shared opener rather than a hand-rolled copy of it. This block
            already carried `SectionHeading`'s exact type scale, so the only
            thing the local copy contributed was a lede sitting at `mt-4`
            where every other section's sits at `mt-5`. */}
        <SectionHeading
          align="center"
          kicker={coverage.kicker}
          kickerIcon={<MapPin aria-hidden className="size-3" strokeWidth={2.6} />}
          heading={coverage.heading}
          lede={coverage.lede}
          className="relative"
        />

        {/* The left column keeps a hard 20rem floor. On a pure fractional
            split it collapsed at the 1024–1280 range to the point where the
            "Live Now" pill wrapped onto two lines and the body text ran four
            words wide. */}
        <div className="section-body grid gap-4 lg:grid-cols-[minmax(20rem,0.85fr)_minmax(0,2fr)] lg:items-stretch">
          {/* The live city. */}
          <Reveal className="card flex items-center gap-5 p-6 sm:p-7">
            {/* Building glyph in a soft green tile — stands in for the live
                city's landmark art, sized to the card. */}
            <div
              aria-hidden
              className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-success-soft sm:size-24"
            >
              <Building2 className="size-10 text-success sm:size-12" strokeWidth={1.6} />
            </div>

            <div className="min-w-0">
              <h3 className="font-display text-[1.625rem] text-ink">{coverage.live.city}</h3>

              <span className="mt-2.5 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-success-soft px-3 py-1 text-[12.5px] font-semibold text-success">
                {/* A live status deserves a live cue. This is the one
                    animation on the page standing in for a real state
                    rather than for an entrance. */}
                <span aria-hidden className="relative flex size-1.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-success/70" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-success" />
                </span>
                {coverage.live.badge}
              </span>

              <p className="mt-3 text-[12.5px] leading-relaxed text-ink-muted">
                {coverage.live.body}
              </p>
            </div>
          </Reveal>

          {/* The cities that are not live yet, one rung down in every
              dimension the eye reads as importance: recessed ground,
              smaller landmarks, no status pill of their own. */}
          <Reveal delay={100} className="panel p-6 sm:p-7">
            <h3 className="text-[15px] font-bold text-ink">{coverage.comingSoonTitle}</h3>

            <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {coverage.comingSoon.map((city) => (
                <li
                  key={city}
                  className="card flex flex-col items-center justify-center gap-2.5 px-2 py-4 text-center"
                >
                  <div
                    aria-hidden
                    className="flex size-12 items-center justify-center rounded-xl bg-black/[0.04]"
                  >
                    <Building2 className="size-6 text-ink-muted" strokeWidth={1.6} />
                  </div>
                  <span className="text-[12.5px] font-semibold text-ink">{city}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
