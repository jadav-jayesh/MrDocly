import { ChevronDown } from "lucide-react";
import { faq } from "@/data/content.js";
import { Reveal } from "@/components/ui/Reveal.jsx";

/**
 * FAQ.
 *
 * Native <details>/<summary>: keyboard operable, findable by the browser's
 * in-page search even while collapsed, and it works with JavaScript off. A
 * hand-built accordion buys an animation and loses all three.
 *
 * No `name` attribute — these are not mutually exclusive. Someone comparing
 * "can I set my consultation fees" against "is there any setup cost" should
 * be able to hold both open.
 *
 * The design gives this section no visible heading: it runs straight from
 * the coverage map into a twelve-row grid. The heading is kept for the
 * document outline and hidden visually rather than dropped — a screen
 * reader landing here otherwise meets twelve unlabelled disclosure widgets
 * with nothing saying what they are.
 *
 * Three columns, read column by column exactly as the design orders them,
 * which is why the data is stored pre-columnised rather than as one list
 * flowed by CSS — `columns-3` would reflow the order at every breakpoint
 * and break the intended pairing.
 */
export function Faq() {
  return (
    <section id="faq" className="section pt-0 lg:pt-0">
      <div className="container-page">
        <h2 className="sr-only">Frequently asked questions</h2>

        <div className="grid gap-x-5 gap-y-2.5 lg:grid-cols-3">
          {faq.columns.map((column, columnIndex) => (
            <Reveal key={columnIndex} delay={columnIndex * 90} className="space-y-2.5">
              {column.map((item) => (
                <details
                  key={item.q}
                  className="group rounded-xl border border-border bg-surface px-4 shadow-[var(--edge-light),var(--shadow-xs)] transition-colors duration-200 ease-[var(--ease-swift)] open:bg-surface hover:border-border-strong"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3.5 text-[14px] font-medium text-ink marker:content-none">
                    {item.q}
                    <ChevronDown
                      aria-hidden
                      className="size-4 shrink-0 text-ink-faint transition-transform duration-200 ease-[var(--ease-swift)] group-open:rotate-180 group-open:text-brand"
                      strokeWidth={2.2}
                    />
                  </summary>

                  <p className="border-t border-border pb-4 pt-3 text-[13.5px] leading-relaxed text-ink-soft">
                    {item.a}
                  </p>
                </details>
              ))}
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
