import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { Logo } from "./Logo.jsx";
import { WhatsAppGlyph } from "./WhatsAppGlyph.jsx";
import { nav } from "@/data/content.js";
import { APP_URL, API_URL, whatsappLink } from "@/lib/config.js";
import { cn } from "@/lib/cn.js";

/**
 * Same-origin probe of the app's session (GET /api/auth/status). Returns the
 * dashboard path when a session exists so the header can offer "Go to
 * Dashboard" instead of "Doctor Login". Never throws — a logged-out visitor
 * (or any hiccup) just falls back to the login CTA.
 */
function useAuthStatus() {
  const [auth, setAuth] = useState(null);
  useEffect(() => {
    let alive = true;
    fetch(`${API_URL}/api/auth/status`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { loggedIn: false }))
      .then((d) => alive && setAuth(d))
      .catch(() => alive && setAuth({ loggedIn: false }));
    return () => {
      alive = false;
    };
  }, []);
  return auth;
}

/**
 * Header.
 *
 * A plain white bar with a hairline underneath, exactly as the design draws
 * it — the nav is dark on white at every scroll position rather than fading
 * in over the hero, because the hero's own artwork is pale enough that a
 * transparent header would leave the links floating with no ground under
 * them.
 */
export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const auth = useAuthStatus();
  const loggedIn = auth?.loggedIn;
  const primaryHref = loggedIn ? `${APP_URL}${auth.path}` : `${APP_URL}/login`;
  const primaryLabel = loggedIn ? "Go to Dashboard" : "Doctor Login";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // An open drawer must not scroll the page behind it, and Escape must close
  // it — both are what a visitor expects and neither is free.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 border-b bg-surface transition-shadow duration-300 ease-[var(--ease-swift)]",
        scrolled || open
          ? "border-border shadow-[0_1px_0_rgb(255_255_255/0.6),0_8px_24px_-18px_rgb(19_26_54/0.45)]"
          : "border-border/70",
      )}
    >
      <div className="container-page flex h-16 items-center justify-between gap-4 lg:h-[4.5rem]">
        <Logo />

        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {nav.map((item) => (
            <NavLink
              key={item.label}
              item={item}
              className="rounded-lg px-3 py-2 text-[0.9375rem] font-medium text-ink transition-colors duration-200 hover:bg-brand-soft hover:text-brand"
            />
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={whatsappLink()}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-whatsapp hidden h-11 rounded-full px-5 text-sm sm:inline-flex"
          >
            <WhatsAppGlyph className="size-[18px]" />
            Book on WhatsApp
          </a>
          <a
            href={primaryHref}
            className="btn btn-secondary hidden h-11 rounded-full px-5 text-sm sm:inline-flex"
          >
            {primaryLabel}
          </a>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-surface text-ink shadow-[var(--edge-light),var(--shadow-xs)] transition-colors duration-200 hover:border-border-strong hover:bg-surface-sunken lg:hidden"
          >
            {open ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div
          id="mobile-nav"
          className="animate-rise border-t border-border bg-surface shadow-[var(--shadow-soft)] lg:hidden"
        >
          <nav aria-label="Mobile" className="container-page flex flex-col py-3">
            {nav.map((item) => (
              <NavLink
                key={item.label}
                item={item}
                onNavigate={() => setOpen(false)}
                className="rounded-lg px-3 py-3 text-base font-medium text-ink transition-colors duration-200 hover:bg-brand-soft hover:text-brand"
              />
            ))}
            <a
              href={whatsappLink()}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="btn btn-whatsapp mt-3 w-full rounded-full"
            >
              <WhatsAppGlyph className="size-5" />
              Book on WhatsApp
            </a>
            <a
              href={primaryHref}
              onClick={() => setOpen(false)}
              className="btn btn-secondary mt-2 w-full rounded-full"
            >
              {primaryLabel}
            </a>
          </nav>
        </div>
      ) : null}
    </header>
  );
}

/**
 * One nav entry.
 *
 * Both entries are routes now, and the one matching the current path is
 * marked — with `aria-current` for a screen reader and a mint pill for
 * everyone else, the same treatment the doctor page's own header gives its
 * active tab. Without it the pair read as two buttons that never respond.
 *
 * Clicking the tab you are already on scrolls back to the top rather than
 * doing nothing: a router Link to the current route is a no-op, and a tab
 * that visibly ignores a tap reads as broken.
 *
 * `href` items (in-page anchors) are still supported for any future entry:
 * off "/" they become a Link to "/#anchor" so `ScrollToTop` in App.jsx can
 * perform the scroll once the target page has mounted.
 */
function NavLink({ item, onNavigate, className }) {
  const { pathname } = useLocation();

  if (item.to) {
    // Segment-exact: a plain startsWith marks "For Doctors" active on
    // /doctors, which is the patient-facing directory and belongs to the
    // other tab entirely.
    const active =
      pathname === item.to ||
      (item.to !== "/" && pathname.startsWith(`${item.to}/`)) ||
      (item.alsoActiveOn ?? []).some((path) => pathname === path || pathname.startsWith(`${path}/`));
    return (
      <Link
        to={item.to}
        aria-current={active ? "page" : undefined}
        onClick={(event) => {
          if (active) {
            event.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
          onNavigate?.();
        }}
        className={cn(className, active && "bg-brand-soft font-semibold text-brand")}
      >
        {item.label}
      </Link>
    );
  }

  if (pathname !== "/") {
    return (
      <Link to={{ pathname: "/", hash: item.href }} onClick={onNavigate} className={className}>
        {item.label}
      </Link>
    );
  }

  return (
    <a href={item.href} onClick={onNavigate} className={className}>
      {item.label}
    </a>
  );
}

export { WhatsAppGlyph };
