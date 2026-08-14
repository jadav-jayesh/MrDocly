import { languages } from "@/data/content.js";
import { Icon } from "@/components/ui/Icon.jsx";
import { Reveal } from "@/components/ui/Reveal.jsx";
import { cn } from "@/lib/cn.js";

/**
 * Languages — three cards, not a comparison table.
 *
 * The product runs the same booking end to end in all three, so this
 * section only has to say that plainly. It gets the design's quiet
 * treatment rather than the full section opener — a small green kicker over
 * one line of body copy — because it is a supporting proof point sitting
 * between two louder sections, not a claim that needs its own stage.
 *
 * Each native name carries its own `lang` attribute: without it a screen
 * reader pronounces Devanagari and Gujarati script with an English voice,
 * which is unintelligible. The Gujarati card renders the script alone, per
 * the design — see the note on `languages.cards` in content.js.
 */
export function Languages() {
  return (
    <section id="languages" className="section pt-0 lg:pt-0">
      <div className="container-page">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-brand">
            {languages.kicker}
          </p>
          <h2 className="mt-2 text-[15px] font-medium text-ink-soft sm:text-[16px]">
            {languages.heading}
          </h2>
        </Reveal>

        <div className="section-body grid gap-4 sm:grid-cols-3">
          {languages.cards.map((card, index) => (
            <Reveal
              key={card.code}
              delay={index * 90}
              className="card card-interactive flex items-center justify-center gap-3 rounded-2xl px-6 py-6"
            >
              {card.icon ? (
                <Icon name={card.icon} className="size-8 shrink-0 text-brand" strokeWidth={1.9} />
              ) : null}

              <span className={cn(card.icon ? "text-left" : "text-center")}>
                <span
                  lang={card.code}
                  className={cn(
                    "block font-display leading-[1.15]",
                    card.accent ? "text-[1.625rem] text-brand" : "text-[1.375rem] text-ink",
                  )}
                >
                  {card.native}
                </span>
                <span className="mt-1 block text-[12.5px] text-ink-muted">{card.english}</span>
              </span>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
