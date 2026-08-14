import { useReveal } from "@/hooks/use-reveal.js";
import { cn } from "@/lib/cn.js";

/**
 * Fades a block up the first time it enters the viewport.
 *
 * `delay` staggers siblings in a grid. It is capped at the call site rather
 * than here — a twelfth card waiting 600ms feels broken, not choreographed.
 */
export function Reveal({ as: Tag = "div", delay = 0, className, style, children, ...rest }) {
  const { ref, visible } = useReveal();

  // `style` is merged rather than spread through `...rest` — a caller passing
  // its own inline style (a CSS custom property for a layout offset, say)
  // would otherwise silently replace the stagger delay set here.
  const merged = delay || style ? { ...(delay ? { transitionDelay: `${delay}ms` } : null), ...style } : undefined;

  return (
    <Tag
      ref={ref}
      data-visible={visible}
      style={merged}
      className={cn("reveal", className)}
      {...rest}
    >
      {children}
    </Tag>
  );
}
