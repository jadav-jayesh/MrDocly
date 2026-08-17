import { Heart } from "lucide-react";
import { footer } from "@/data/content.js";

/**
 * Footer.
 *
 * One quiet row: copyright, the three legal links, and the sign-off — the
 * design puts the whole of the closing ask in the green CTA band directly
 * above this, so repeating it here would be a second, weaker close.
 */
export function Footer() {
  return (
    <footer className="bg-bg">
      <div className="container-page flex flex-col items-center gap-4 py-7 text-[13px] text-ink-muted sm:flex-row sm:justify-between sm:gap-6">
        <p>{footer.copyright}</p>

        <nav aria-label="Legal" className="flex flex-wrap items-center justify-center gap-x-7 gap-y-2">
          {footer.links.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="underline-offset-4 transition-colors duration-200 hover:text-brand hover:underline"
            >
              {link.label}
            </a>
          ))}
          <a
            href={footer.doctorLogin.href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline-offset-4 transition-colors duration-200 hover:text-brand hover:underline"
          >
            {footer.doctorLogin.label}
          </a>
        </nav>

        <p className="flex items-center gap-1.5">
          {footer.madeWith.before}
          <Heart aria-hidden className="size-3.5 fill-danger text-danger" />
          {footer.madeWith.after}
        </p>
      </div>
    </footer>
  );
}
