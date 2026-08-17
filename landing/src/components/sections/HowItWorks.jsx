import { bookingProcess } from "@/data/content.js";
import { Icon } from "@/components/ui/Icon.jsx";
import { Reveal } from "@/components/ui/Reveal.jsx";

/**
 * How it works — the six-stage pipeline as a process, not a list of cards.
 *
 * The arrows between nodes are what make six separate steps read as one
 * pipeline rather than six unrelated facts. They are rendered as real grid
 * cells between the steps and hidden the moment the row wraps, because an
 * arrow pointing at the item below it is worse than no arrow at all.
 */
export function HowItWorks() {
  // The one section on the page that keeps `.section`'s top padding. Every
  // other one is `pt-0`, because the page's rhythm is carried by bottom
  // padding alone — but the thing above this is the trust strip, which is
  // pulled up into the hero on a negative margin and contributes no bottom
  // spacing of its own. Without a top pad here the strip and this heading
  // would sit flush.
  return (
    <section id="how-it-works" className="section bg-bg">
      <div className="container-page">
        <Reveal className="mx-auto max-w-3xl text-center">
          <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-brand">
            {bookingProcess.kicker}
          </p>
          <h2 className="font-display mt-3 text-[1.75rem] text-ink sm:text-[2.125rem] lg:text-[2.375rem]">
            {bookingProcess.heading}
          </h2>
        </Reveal>

        <ol className="section-body grid grid-cols-2 items-start gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-[repeat(6,minmax(0,1fr))] lg:gap-x-0">
          {bookingProcess.steps.map((step, index) => (
            <Reveal
              as="li"
              key={step.number}
              delay={index * 70}
              className="relative flex flex-col items-center gap-2 px-1 text-center"
            >
              {index > 0 ? <StepArrow /> : null}

              <span className="grid size-[4.5rem] place-items-center rounded-full border border-border bg-surface text-brand shadow-[var(--edge-light),var(--shadow-xs)]">
                <Icon name={step.icon} className="size-8" strokeWidth={1.8} />
              </span>

              <span className="mt-2 text-[13px] font-bold tabular-nums text-brand">{step.number}</span>
              <h3 className="whitespace-pre-line text-[14px] font-bold leading-snug text-ink">
                {step.title}
              </h3>
              <p className="max-w-[11rem] text-[12.5px] leading-relaxed text-ink-soft">{step.body}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Sits in the gap to the left of its own step, vertically centred on the
 * icon circle. Only drawn at the breakpoint where all six steps are on one
 * row — at every narrower width the row wraps and the arrow would point at
 * the wrong neighbour. */
function StepArrow() {
  return (
    <svg
      viewBox="0 0 48 12"
      fill="none"
      aria-hidden
      className="absolute -left-6 top-[2.25rem] hidden h-3 w-12 -translate-y-1/2 text-ink-faint lg:block"
    >
      <path
        d="M2 6h40m0 0-5-4m5 4-5 4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
