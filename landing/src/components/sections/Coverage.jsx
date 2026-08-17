import { MapPin } from "lucide-react";
import { coverage } from "@/data/content.js";
import { Reveal } from "@/components/ui/Reveal.jsx";
import { SectionHeading } from "@/components/ui/SectionHeading.jsx";

/**
 * The city landmarks, cropped straight from the approved design, one file
 * per city — see `public/images/coverage`.
 *
 * Deliberately these rather than the vector marks in the brand asset pack:
 * every `locations/*.svg` in that pack draws the same generic three-stroke
 * building for all six cities and bakes the city name and status into the
 * file as Arial `<text>`. That would lose the six distinct landmarks the
 * design is actually built on, put un-selectable, un-translatable,
 * un-restylable text inside an image, and hard-code a green that no longer
 * tracks the theme. The crops keep the drawings the design approved.
 */
const LANDMARK_SRC = {
  // Cut fresh from the current design rather than reused from the earlier
  // `nadiad.png`, which is from a previous revision of the mock: it draws a
  // gateway rather than the church this design shows, and bakes a verified
  // check badge into the bitmap that nothing on this card asks for.
  Nadiad: "/images/coverage/nadiad-church.png?v=2",
  Ahmedabad: "/images/coverage/ahmedabad.png?v=2",
  Vadodara: "/images/coverage/vadodara.png?v=2",
  Gandhinagar: "/images/coverage/gandhinagar.png?v=2",
  Anand: "/images/coverage/anand.png?v=2",
  Surat: "/images/coverage/surat.png?v=2",
};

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
        {/* The dotted map — decorative, and the one thing in this section
            allowed to sit outside the measure. Hidden below lg, where it
            would collide with the centred heading rather than frame it.
            Its background was keyed out to transparency; as shipped it was
            an opaque near-white bitmap that drew a visible pale rectangle
            over the page. */}
        <img
          src="/images/coverage/dot-map.png?v=2"
          alt=""
          aria-hidden
          className="pointer-events-none absolute right-0 top-0 hidden w-[240px] opacity-80 lg:block xl:w-[300px]"
        />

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
            {/* Height-constrained with `w-auto`, never `size-*`: the landmark
                art is a different aspect ratio in every file, and a square
                box would squash each one differently. */}
            <img
              src={LANDMARK_SRC[coverage.live.city]}
              alt=""
              aria-hidden
              className="h-20 w-auto shrink-0 object-contain sm:h-24"
            />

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
                  <img
                    src={LANDMARK_SRC[city]}
                    alt=""
                    aria-hidden
                    className="h-14 w-auto max-w-full object-contain"
                  />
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
