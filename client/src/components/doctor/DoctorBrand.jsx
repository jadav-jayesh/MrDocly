import { Link } from "react-router-dom";
import { cn } from "@/lib/cn.js";

/**
 * The MrDocly masthead as the doctor design draws it: the wordmark alone, in
 * the page's own face and navy.
 *
 * No badge or glyph sits beside it. The doctor page is a separate design from
 * the patient page but it is one company, and both mastheads are now the name
 * set as text — only the face and colour are this page's own.
 */
export function DoctorLogo({ className, textClassName = "text-[1.375rem]" }) {
  return (
    <Link to="/doctor" className={cn("inline-flex items-center rounded-lg", className)}>
      <DoctorWordmark className={textClassName} />
      <span className="sr-only">— MrDocly for doctors, home</span>
    </Link>
  );
}

/**
 * The wordmark on its own, for the mockups on this page that draw it as part
 * of a rendered interface rather than as the page's own masthead link.
 */
export function DoctorWordmark({ className }) {
  return (
    <span
      className={cn("font-extrabold leading-none tracking-[-0.03em] text-[var(--mr-navy)]", className)}
    >
      MrDocly
    </span>
  );
}

/** The filled green tick that prefixes every checklist row on this page. */
export function CheckDot({ className = "size-5" }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden className={cn("shrink-0", className)}>
      <circle cx="10" cy="10" r="10" fill="var(--mr-green)" />
      <path
        d="m5.8 10.3 2.7 2.7 5.7-5.9"
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * A star rating. Rendered as an image with a text alternative rather than as
 * five decorative glyphs, so "4.8 out of 5" reaches a screen reader once
 * instead of as five unlabelled shapes.
 */
export function Stars({ count = 5, label, className = "size-[13px]" }) {
  return (
    <span role="img" aria-label={label ?? `${count} out of 5 stars`} className="inline-flex gap-[3px]">
      {Array.from({ length: count }, (_, index) => (
        <svg key={index} viewBox="0 0 24 24" aria-hidden className={cn("fill-[var(--mr-amber)]", className)}>
          <path d="M12 2.5l2.9 5.9 6.6.9-4.8 4.6 1.2 6.5L12 17.3l-5.9 3.1 1.2-6.5L2.5 9.3l6.6-.9z" />
        </svg>
      ))}
    </span>
  );
}
