import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/cn.js";

/**
 * The MrDocly masthead: the wordmark, set as live text.
 *
 * There is no badge or glyph beside it — the identity here is typographic, and
 * the name carries it on its own. Live text rather than artwork means it stays
 * crisp at every density, scales with the type ramp, and is selectable and
 * searchable.
 *
 * It sits in a header now shared with /doctor, where `#top` names no element
 * and the anchor would be inert — off "/" the wordmark does what a masthead is
 * expected to do and returns home.
 */
export function Logo({ className, textClassName = "text-[1.5rem] lg:text-[1.625rem]" }) {
  const { pathname } = useLocation();
  const shared = {
    className: cn("inline-flex items-center rounded-lg", className),
    "aria-label": "MrDocly — home",
  };

  const content = <LogoWordmark className={textClassName} />;

  if (pathname !== "/") return <Link to="/" {...shared}>{content}</Link>;

  return (
    <a href="#top" {...shared}>
      {content}
    </a>
  );
}

/**
 * The wordmark on its own, for the mockups that draw it as part of a rendered
 * interface rather than as the page's own masthead link.
 */
export function LogoWordmark({ className }) {
  return (
    <span className={cn("font-display leading-none tracking-[-0.03em] text-ink", className)}>
      MrDocly
    </span>
  );
}
