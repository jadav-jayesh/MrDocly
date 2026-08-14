import { cn } from "@/lib/cn.js";
import { Reveal } from "./Reveal.jsx";

/**
 * The shared section opener: kicker, H2, optional lede.
 *
 * One component so the vertical rhythm and type scale can't drift section to
 * section — the fastest way for a long page to start looking assembled rather
 * than designed.
 */
export function SectionHeading({ kicker, kickerIcon, heading, lede, align = "left", className }) {
  const centered = align === "center";

  return (
    <Reveal className={cn(centered && "mx-auto text-center", "max-w-2xl", className)}>
      {kicker ? (
        <p className={cn("kicker", centered && "justify-center")}>
          {kickerIcon ?? <span aria-hidden className="kicker-dot" />}
          {kicker}
        </p>
      ) : null}

      <h2 className={cn("font-display text-[2rem] text-ink sm:text-[2.375rem] lg:text-[2.875rem]", kicker && "mt-5")}>
        {heading}
      </h2>

      {lede ? (
        <p className={cn("mt-5 text-[1.0625rem] leading-[1.65] text-ink-soft", centered && "mx-auto")}>
          {lede}
        </p>
      ) : null}
    </Reveal>
  );
}
