import { Fragment } from "react";
import { ArrowRight, Check, CheckCheck } from "lucide-react";
import { sixMessages } from "@/data/content.js";
import { whatsappLink } from "@/lib/config.js";
import { Reveal } from "@/components/ui/Reveal.jsx";
import { WhatsAppGlyph } from "@/components/layout/WhatsAppGlyph.jsx";
import { cn } from "@/lib/cn.js";

/**
 * Six messages — the whole booking, one card per step.
 *
 * Rebuilt from the supplied design reference
 * (`MrDocly_Six_Message_Booking_Assets/source/six-message-section-reference.webp`)
 * and wired to that pack's real SVGs, copied verbatim into
 * `public/images/six-messages/`: the six step icons, `security-strip.svg` for
 * the footer plate, and `step-connector.svg` tiled behind `.step-connector`.
 *
 * What is deliberately *not* taken from the pack are its `ui/*-message.svg`
 * bubbles and `ui/step-N-badge.svg` numerals. Both bake their copy into SVG
 * `<text>` nodes set in Arial at a fixed 8px, which the pack's own README
 * rules out — "keep all important text as HTML for SEO, accessibility and
 * responsive behavior" — and which would also drop Inter for Arial in the
 * middle of the page. They are rebuilt here as HTML carrying those files'
 * exact fills (`--bubble-*`, set from the SVGs in globals.css) and the badge's
 * exact green, so the render matches the reference without the text being
 * locked into an image.
 *
 * Layout follows the reference at 2xl and up: kicker centred over the band,
 * heading block left, six cards in one row to its right. Below that the row
 * steps 6 → 3 → 2 → 1 column. The dashed connectors are drawn only while all
 * six cards share a row — a rule pointing at the card *below* its neighbour
 * is worse than no rule at all.
 */
export function SixMessages() {
  const { kicker, heading, lede, proof, steps, security } = sixMessages;

  // `pt-0` like every other section on the page: the page's 120px (80px below
  // lg) rhythm is produced by each section's *bottom* padding alone, so a
  // section that also pads its top stacks two gaps into one 240px hole. This
  // one did, and it was the largest gap on the page. The only section that
  // keeps its top padding is `HowItWorks` — see the note there.
  return (
    <section id="six-messages" className="section pt-0 lg:pt-0">
      <div className="container-page">
        {/* Not the shared `.panel` — its two radial washes read as a distinctly
            green band, where the reference draws this as an almost neutral
            plate that the white cards lift off. A flat, heavily diluted
            sunken tint is what that is. */}
        <div className="rounded-[var(--radius-panel)] border border-border bg-surface-sunken/55 px-5 py-10 sm:px-8 lg:px-10 lg:py-12">
          <Reveal className="flex justify-center">
            <p className="kicker">{kicker}</p>
          </Reveal>

          <div className="mt-9 grid gap-9 2xl:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] 2xl:gap-7">
            <Reveal>
              <h2 className="font-display text-[1.875rem] text-ink sm:text-[2.25rem] 2xl:text-[2rem] [text-wrap:initial]">
                <span className="block">{heading.lead}</span>
                <span className="block">
                  {heading.rest} <span className="text-brand">{heading.accent}</span>
                </span>
              </h2>

              <p className="mt-5 max-w-[34ch] text-[15px] leading-relaxed text-ink-soft">{lede}</p>

              <p className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] font-semibold text-brand">
                {/* The pack's whatsapp.svg is a complete plate — pale mint disc
                    included — so it is drawn as an image and given no ring of
                    its own. Decorative: the row's words carry the meaning. */}
                <img src="/images/six-messages/whatsapp.svg" alt="" className="size-5 shrink-0" />
                {proof.map((item, index) => (
                  <Fragment key={item}>
                    {index > 0 ? (
                      <span aria-hidden className="text-ink-faint">
                        ·
                      </span>
                    ) : null}
                    <span>{item}</span>
                  </Fragment>
                ))}
              </p>
            </Reveal>

            <ol className="grid grid-cols-1 gap-x-4 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {steps.map((step, index) => (
                <Reveal
                  as="li"
                  key={step.title}
                  delay={index * 70}
                  className="relative flex min-w-0 flex-col"
                >
                  {/* Sits in the grid gap to this card's left, centred on the
                      icon plate. Only from xl, where the six share one row. */}
                  {index > 0 ? (
                    <span
                      aria-hidden
                      className="step-connector absolute -left-4 top-[3.875rem] hidden h-5 w-4 -translate-y-1/2 xl:block"
                    />
                  ) : null}

                  <div className="card flex flex-1 flex-col rounded-2xl px-3 pb-4 pt-9 text-center">
                    {/* Half in, half out of the card's top edge, as drawn. Not
                        aria-hidden: an ordered list is announced inconsistently
                        across screen readers, so the step number stays real
                        text that is guaranteed to be read. */}
                    <span className="absolute -top-3.5 left-1/2 z-10 grid size-7 -translate-x-1/2 place-items-center rounded-full bg-brand text-[12px] font-bold tabular-nums text-on-brand shadow-[var(--edge-light-strong),var(--shadow-brand)]">
                      {index + 1}
                    </span>

                    <img src={step.icon} alt="" className="mx-auto size-[3.25rem]" />

                    {/* Two lines' worth of space whether the title needs one or
                        two, so every bubble in the row starts on the same
                        baseline instead of stair-stepping. */}
                    <h3 className="mt-3 min-h-[2.6em] text-[13px] font-bold leading-[1.3] text-ink">
                      {step.title}
                    </h3>

                    <Bubble message={step.message} />
                  </div>

                  <p className="mt-4 text-center text-[12px] leading-snug text-ink-soft">
                    {step.caption}
                  </p>
                </Reveal>
              ))}
            </ol>
          </div>

          <Reveal className="mt-10 flex flex-col gap-5 rounded-2xl border border-border bg-surface px-5 py-5 shadow-[var(--edge-light),var(--shadow-xs)] sm:flex-row sm:items-center sm:gap-6 sm:px-7">
            <img src={security.icon} alt="" className="size-12 shrink-0" />

            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-bold text-ink">{security.title}</p>
              <p className="mt-1 text-[13.5px] leading-relaxed text-ink-soft">{security.body}</p>
            </div>

            <a
              href={whatsappLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp shrink-0 rounded-full"
            >
              <WhatsAppGlyph className="size-5" />
              {security.cta}
              <ArrowRight aria-hidden className="size-4" />
            </a>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/**
 * One WhatsApp bubble inside a step card.
 *
 * `flex-1` is what makes all six bubbles the same height: the cards are already
 * stretched to a common height by the grid, so letting the bubble absorb the
 * slack means a two-line message and a four-line one end on the same edge
 * rather than leaving a ragged pocket of white under the short ones. `min-h`
 * is the floor for the stacked layouts, where there is no row to match, and
 * `mt-auto` pins the meta line to the bottom in both cases.
 */
function Bubble({ message }) {
  const sent = message.tone === "sent";
  const mint = sent || message.tone === "confirmed";

  return (
    <div
      className={cn(
        "mt-3 flex min-h-[5.5rem] flex-1 flex-col rounded-xl border px-2.5 py-2 text-left",
        mint ? "border-bubble-mint-line bg-bubble-mint" : "border-bubble-cool-line bg-bubble-cool",
      )}
    >
      {message.lead ? (
        <p className="flex items-start justify-between gap-1.5 text-[11.5px] font-bold leading-[1.45] text-ink">
          <span className="min-w-0">{message.lead}</span>
          <span className="mt-px grid size-4 shrink-0 place-items-center rounded-full bg-brand text-on-brand">
            <Check aria-hidden className="size-2.5" strokeWidth={3.5} />
          </span>
        </p>
      ) : null}

      <p className={cn("text-[11.5px] leading-[1.45] text-ink", message.lead && "mt-1.5")}>
        {message.body.map((part, index) =>
          typeof part === "string" ? (
            part
          ) : (
            <strong key={index} className="font-bold">
              {part.strong}
            </strong>
          ),
        )}
      </p>

      {/* `--ink-muted`, not `--ink-faint`: the faint grey measures ~3.2:1 on
          both bubble fills, which is under AA for 10px text. The pack's own
          SVGs set these in #64748B for the same reason; muted is that value's
          nearest in-system equivalent and clears 4.5:1 on mint and cool
          alike. */}
      <p className="mt-auto flex items-center justify-end gap-1 pt-2 text-[10px] text-ink-muted">
        <span>{message.time}</span>
        {/* Delivered-and-read ticks belong only on the message the patient
            sent — WhatsApp never draws them on an incoming bubble. */}
        {sent ? <CheckCheck aria-hidden className="size-3 text-brand" strokeWidth={2.5} /> : null}
      </p>
    </div>
  );
}
