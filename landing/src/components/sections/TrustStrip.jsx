import { trustStrip } from "@/data/content.js";
import { Icon } from "@/components/ui/Icon.jsx";
import { Reveal } from "@/components/ui/Reveal.jsx";
import { cn } from "@/lib/cn.js";

/**
 * TrustStrip.
 *
 * Five quick "yes, and it's safe" answers in one raised bar that straddles
 * the seam between the hero and the rest of the page — pulled up over the
 * hero's bottom edge on purpose, so it reads as one object bridging the two
 * rather than as the first row of the next section.
 */
export function TrustStrip() {
  return (
    <div className="relative z-10 -mt-16 lg:-mt-24">
      <div className="container-page">
        <Reveal className="card flex flex-wrap items-center justify-center gap-y-4 rounded-[1.75rem] px-3 py-4 shadow-[var(--edge-light),var(--shadow-raised)] sm:px-5 lg:flex-nowrap lg:py-5">
          {trustStrip.map((item, index) => (
            <span
              key={item.label}
              className={cn(
                "flex flex-1 basis-1/2 items-center justify-center gap-2.5 px-2 text-center text-[13.5px] font-medium text-ink sm:basis-1/3 lg:basis-0 lg:px-4",
                index > 0 && "lg:border-l lg:border-border",
              )}
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                <Icon name={item.icon} className="size-[17px]" strokeWidth={2} />
              </span>
              <span className="text-left">{item.label}</span>
            </span>
          ))}
        </Reveal>
      </div>
    </div>
  );
}
