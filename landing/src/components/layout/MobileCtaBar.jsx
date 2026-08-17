import { WhatsAppGlyph } from "./Header.jsx";
import { whatsappLink } from "@/lib/config.js";

/**
 * A persistent WhatsApp button for small screens.
 *
 * The header's own "Book on WhatsApp" button is `hidden` below `sm` to make
 * room for the logo and the menu button — which meant a mobile visitor, the
 * majority of this audience, had no visible way to act until they either
 * scrolled to a section CTA or opened the hamburger menu. For a visitor who
 * already trusts WhatsApp more than an unfamiliar site, that's the one
 * button that should never require a search. Thumb-reachable, always on
 * screen, gone entirely at `sm` and up where the header CTA already does
 * this job.
 */
export function MobileCtaBar() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgb(19_26_54/0.2)] backdrop-blur-xl sm:hidden">
      <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp w-full">
        <WhatsAppGlyph />
        Book on WhatsApp
      </a>
    </div>
  );
}
