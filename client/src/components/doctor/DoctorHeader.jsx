import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Menu, X } from "lucide-react";
import { doctorHeaderCtas, doctorNav, doctorResources } from "@/data/doctor-content.js";
import { DoctorLogo } from "./DoctorBrand.jsx";
import { cn } from "@/lib/cn.js";

/**
 * The doctor page's own header.
 *
 * Not the patient page's `Header.jsx`: the design draws a different bar here —
 * a different nav set, a "Resources" disclosure, and a Log in / Sign up free
 * pair in place of "Book on WhatsApp" — and the active item is underlined
 * rather than tinted. Sharing one component between the two would mean
 * branching it on route, which is how a shared component stops being shared.
 */
export function DoctorHeader() {
  const [open, setOpen] = useState(false);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const resourcesRef = useRef(null);

  // An open drawer must not scroll the page behind it, and Escape closes
  // whichever of the two is open.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      setResourcesOpen(false);
    };
    const onPointerDown = (event) => {
      if (resourcesRef.current && !resourcesRef.current.contains(event.target)) setResourcesOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--mr-border)] bg-white">
      <div className="doc-container flex h-[4.5rem] items-center justify-between gap-4">
        <DoctorLogo />

        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {doctorNav.map((item) => <NavItem key={item.label} item={item} />)}

          <span ref={resourcesRef} className="relative">
            <button
              type="button"
              onClick={() => setResourcesOpen((value) => !value)}
              aria-expanded={resourcesOpen}
              className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-[0.9375rem] font-medium text-[var(--mr-navy)] transition-colors duration-200 hover:text-[var(--mr-green-ink)]"
            >
              {doctorResources.label}
              <ChevronDown
                aria-hidden
                className={cn("size-4 transition-transform duration-200", resourcesOpen && "rotate-180")}
              />
            </button>

            {resourcesOpen ? (
              <span className="absolute right-0 top-[calc(100%+0.5rem)] flex w-52 flex-col rounded-[var(--mr-radius-md)] border border-[var(--mr-border)] bg-white p-1.5 shadow-[var(--mr-shadow-md)]">
                {doctorResources.items.map((item) => (
                  <NavItem
                    key={item.label}
                    item={item}
                    onNavigate={() => setResourcesOpen(false)}
                    underline={false}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--mr-navy)] hover:bg-[var(--mr-mint)] hover:text-[var(--mr-green-ink)]"
                  />
                ))}
              </span>
            ) : null}
          </span>
        </nav>

        <div className="flex items-center gap-2.5">
          <a
            href={doctorHeaderCtas.login.href}
            className="doc-btn doc-btn-outline hidden h-11 px-6 text-sm sm:inline-flex"
          >
            {doctorHeaderCtas.login.label}
          </a>
          <a
            href={doctorHeaderCtas.signup.href}
            className="doc-btn doc-btn-primary h-11 px-6 text-sm"
          >
            {doctorHeaderCtas.signup.label}
          </a>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="doctor-mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            className="inline-flex size-11 items-center justify-center rounded-[var(--mr-radius-sm)] border border-[var(--mr-border)] text-[var(--mr-navy)] lg:hidden"
          >
            {open ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div id="doctor-mobile-nav" className="border-t border-[var(--mr-border)] bg-white lg:hidden">
          <nav aria-label="Mobile" className="doc-container flex flex-col py-3">
            {[...doctorNav, ...doctorResources.items].map((item) => (
              <NavItem
                key={item.label}
                item={item}
                onNavigate={() => setOpen(false)}
                underline={false}
                className="rounded-lg px-3 py-3 text-base font-medium text-[var(--mr-navy)] hover:bg-[var(--mr-mint)] hover:text-[var(--mr-green-ink)]"
              />
            ))}
            <a
              href={doctorHeaderCtas.login.href}
              onClick={() => setOpen(false)}
              className="doc-btn doc-btn-outline mt-3 w-full"
            >
              {doctorHeaderCtas.login.label}
            </a>
          </nav>
        </div>
      ) : null}
    </header>
  );
}

/**
 * One nav entry. `to` renders a router Link (an in-app route change, no full
 * reload); `href` renders a plain anchor for the in-page sections. The active
 * item carries the design's green underline and `aria-current`.
 *
 * `underline` is off in the stacked mobile drawer, where the rule would run
 * the full width of a block row and read as a divider rather than as the tab
 * marker it is on the horizontal bar. The mint fill still marks it.
 */
function NavItem({ item, onNavigate, className, underline = true }) {
  const base = cn(
    "relative rounded-lg px-3 py-2 text-[0.9375rem] font-medium transition-colors duration-200",
    item.current
      ? "bg-[var(--mr-mint)] font-semibold text-[var(--mr-green-ink)]"
      : "text-[var(--mr-navy)] hover:text-[var(--mr-green-ink)]",
    className,
  );

  const content = (
    <>
      {item.label}
      {item.current && underline ? (
        <span
          aria-hidden
          className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-[var(--mr-green)]"
        />
      ) : null}
    </>
  );

  if (item.to) {
    return (
      <Link to={item.to} onClick={onNavigate} aria-current={item.current ? "page" : undefined} className={base}>
        {content}
      </Link>
    );
  }

  return (
    <a href={item.href} onClick={onNavigate} className={base}>
      {content}
    </a>
  );
}
