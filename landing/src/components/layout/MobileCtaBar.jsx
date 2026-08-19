import { useEffect, useState } from "react";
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
 * button that should never require a search. Thumb-reachable, gone entirely
 * at `sm` and up where the header CTA already does this job.
 *
 * It stays hidden while the hero's own "Book on WhatsApp" is on screen.
 * Showing both at once put the same green button twice in one viewport, which
 * reads as a mistake rather than as emphasis and wastes the bottom of the
 * screen on a duplicate of what the visitor is already looking at.
 *
 * The hero CTA is found by `[data-primary-cta]` rather than by a ref threaded
 * down through the page, so a page that has no such CTA — the doctors
 * directory — needs no wiring and simply keeps the bar visible throughout.
 */
export function MobileCtaBar() {
  // Starts hidden: the bar's whole purpose is to appear once the hero CTA is
  // gone, and on the landing page that CTA is above the fold. Starting shown
  // would flash the duplicate on every load before the observer's first
  // callback removed it.
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let observer;

    const attach = () => {
      const anchor = document.querySelector("[data-primary-cta]");
      if (!anchor) return false;
      observer = new IntersectionObserver(([entry]) => setVisible(!entry.isIntersecting));
      observer.observe(anchor);
      return true;
    };

    if (attach()) return () => observer.disconnect();

    // No CTA in the DOM yet. On the landing page that means this page simply
    // has none and the bar belongs on screen throughout. On a doctor profile
    // it means the roster has not arrived — that page renders its button only
    // once it knows the fee — so keep watching, or the bar would sit under a
    // duplicate of itself for the rest of the visit.
    setVisible(true);
    const mutations = new MutationObserver(() => {
      if (attach()) mutations.disconnect();
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      mutations.disconnect();
      observer?.disconnect();
    };
  }, []);

  return (
    <div
      // `inert` rather than just translating it away: an off-screen link is
      // still in the tab order and still read by a screen reader, so without
      // this a keyboard user would tab into an invisible button.
      inert={!visible}
      aria-hidden={!visible}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgb(19_26_54/0.2)] backdrop-blur-xl transition-transform duration-300 ease-out sm:hidden ${
        visible ? "translate-y-0" : "translate-y-full"
      }`}
    >
      <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp w-full">
        <WhatsAppGlyph />
        Book on WhatsApp
      </a>
    </div>
  );
}
