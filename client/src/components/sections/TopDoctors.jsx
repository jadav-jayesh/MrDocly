import { useCallback, useEffect, useRef, useState } from "react";
import {
  Baby,
  Brain,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flower2,
  Globe,
  HeartPulse,
  Smile,
  Sparkles,
  Star,
  Stethoscope,
  BadgeCheck,
  ShieldCheck,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { topDoctors } from "@/data/content.js";
import { listDoctors } from "@/lib/api.js";
import { whatsappLink, APP_URL } from "@/lib/config.js";
import { cn } from "@/lib/cn.js";
import { Reveal } from "@/components/ui/Reveal.jsx";
import { SectionHeading } from "@/components/ui/SectionHeading.jsx";
import { WhatsAppGlyph } from "@/components/layout/WhatsAppGlyph.jsx";

/**
 * Top doctors — the only section on this page rendering live data.
 *
 * Everything on a card (name, specialty, fee, rating, next slot) comes from
 * the MrDocly product's own database via this site's `/api/doctors` proxy.
 * That is deliberate and it is the whole point of the section: it makes a
 * checkable claim about named, verified people, so a hard-coded list would
 * be both stale and dishonest the first time an admin verified someone new.
 *
 * Three consequences the implementation has to live with, and does:
 *
 * 1. **It can be empty, slow, or unreachable.** A marketing page must not
 *    depend on a second service being up. Loading renders skeletons, an
 *    unreachable product renders a WhatsApp fallback instead of an error
 *    page, and neither state removes the section's own CTA. Nothing here can
 *    throw during render — every field is treated as nullable because the
 *    API genuinely returns nulls (a freshly verified doctor has no rating,
 *    no languages and no availability yet).
 * 2. **The filter row is data, not a constant.** Specialties come from the
 *    API's `specialties` array — the distinct set that actually has verified
 *    doctors behind it — so a pill can never lead to an empty result the
 *    server already knew about.
 * 3. **Photos are not invented.** `photoUrl` is null for most rows (there is
 *    no upload flow yet), and the fallback is an initials avatar in the
 *    doctor's specialty colour. A stock portrait of someone who is not this
 *    doctor would be a lie on a page about verification.
 */
export function TopDoctors() {
  const [specialty, setSpecialty] = useState("all");
  const [specialties, setSpecialties] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setStatus("loading");

    listDoctors(specialty, { signal: controller.signal })
      .then((result) => {
        if (!active) return;
        if (!result.ok || !Array.isArray(result.data?.doctors)) {
          setStatus("error");
          return;
        }
        setDoctors(result.data.doctors);
        // Only replace the filter row when the server sent one. Keeping the
        // previous list otherwise means the pills never flicker out from
        // under the pointer mid-request.
        if (Array.isArray(result.data.specialties) && result.data.specialties.length > 0) {
          setSpecialties(result.data.specialties);
        }
        setStatus("ready");
      })
      .catch((error) => {
        // `request()` only rethrows on abort, which is this effect cleaning
        // up after itself — not a failure, and not something to render.
        if (error.name !== "AbortError" && active) setStatus("error");
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [specialty, reloadToken]);

  return (
    <section id="top-doctors" className="section pt-0 lg:pt-0">
      <div className="container-page">
        <SectionHeading
          align="center"
          kicker={topDoctors.kicker}
          heading={
            <>
              {topDoctors.heading} <span className="text-brand">{topDoctors.headingAccent}</span>
            </>
          }
          lede={topDoctors.lede}
          className="max-w-3xl"
        />

        <SpecialtyFilter
          specialties={specialties}
          selected={specialty}
          onSelect={setSpecialty}
          busy={status === "loading"}
        />

        {status === "error" ? (
          <ErrorState onRetry={() => setReloadToken((token) => token + 1)} />
        ) : (
          <DoctorRail doctors={doctors} loading={status === "loading"} filtered={specialty !== "all"} />
        )}

        <Assurance />
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ *
 * Specialty colour system
 * ------------------------------------------------------------------ */

/**
 * One entry per specialty: the icon on the avatar badge, the text colour of
 * the specialty label, and the tint behind the avatar and badge.
 *
 * This is the page's only departure from its two-colour palette, and it is
 * scoped to exactly this map so it cannot leak into another section. The
 * reason is legibility, not decoration — a rail of otherwise identical cards
 * is much faster to scan when Pediatrics and Psychiatry are separable at a
 * glance. Every `ink` value below measures at least 4.5:1 on `--surface`
 * (white) and on its own `soft` tint, so the labels clear WCAG AA at the
 * 12–13px they are set in. `--brand` itself is not used here: at 3.45:1 it
 * would be the one entry in the set that fails.
 */
const SPECIALTY_STYLES = {
  Dermatology: { icon: Sparkles, ink: "#a3125e", soft: "#fdf1f6" },
  "General Physician": { icon: Stethoscope, ink: "#0e6ba8", soft: "#eef6fd" },
  Pediatrics: { icon: Baby, ink: "#a2560a", soft: "#fdf4e9" },
  Psychiatry: { icon: Brain, ink: "#6b2fc4", soft: "#f5f1fd" },
  Gynecology: { icon: Flower2, ink: "#9a1fa8", soft: "#fcf0fd" },
  Cardiology: { icon: HeartPulse, ink: "#b31235", soft: "#fdf0f3" },
  Dentist: { icon: Smile, ink: "#0d6b64", soft: "#edf8f7" },
};

/** Neutral slate — used for any specialty the map above doesn't name, so a
 *  new specialty added in the product renders correctly instead of blank. */
const SPECIALTY_FALLBACK = { icon: Stethoscope, ink: "#41506e", soft: "#f1f5f9" };

function specialtyStyle(name) {
  return SPECIALTY_STYLES[name] ?? SPECIALTY_FALLBACK;
}

/* ------------------------------------------------------------------ *
 * Filter row
 * ------------------------------------------------------------------ */

function SpecialtyFilter({ specialties, selected, onSelect, busy }) {
  return (
    <Reveal className="section-body flex flex-wrap items-center justify-center gap-2.5">
      <FilterPill
        label={topDoctors.allFilterLabel}
        active={selected === "all"}
        busy={busy}
        onSelect={() => onSelect("all")}
      />

      {specialties.map((name) => (
        <FilterPill
          key={name}
          label={name}
          active={selected === name}
          busy={busy}
          onSelect={() => onSelect(name)}
        />
      ))}

      <a
        href={`${APP_URL}/doctors`}
        className="ml-1 inline-flex items-center gap-1.5 rounded-full px-2 py-2 text-[13px] font-semibold text-brand transition-colors duration-150 hover:text-brand-hover"
      >
        {topDoctors.viewAllLabel}
        <ArrowRight aria-hidden className="size-4" strokeWidth={2.2} />
      </a>
    </Reveal>
  );
}

/**
 * A filter pill. Built on `.chip` so it inherits the page's pill geometry,
 * with the selected state layered on top.
 *
 * `aria-pressed` rather than a tab/tablist: these do not switch between
 * panels that are all present in the DOM, they re-query the server. A
 * toggle-button group is what that actually is.
 */
function FilterPill({ label, active, busy, onSelect }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={cn(
        "chip cursor-pointer font-semibold",
        active &&
          "border-transparent bg-brand text-on-brand shadow-[var(--edge-light-strong),var(--shadow-brand)] hover:border-transparent hover:bg-brand-hover hover:text-on-brand",
        busy && "opacity-70",
      )}
    >
      {label}
    </button>
  );
}

/* ------------------------------------------------------------------ *
 * The rail
 * ------------------------------------------------------------------ */

/**
 * The horizontally-scrollable card rail.
 *
 * A real scroll container, not a transform-based carousel: it swipes
 * natively on touch, scrolls with shift+wheel and a trackpad, and is
 * reachable by keyboard because the container itself is focusable. The
 * arrows drive `scrollBy` on that same container rather than owning an index
 * of their own, so the two input methods can never disagree about position.
 */
function DoctorRail({ doctors, loading, filtered }) {
  const railRef = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  const syncEdges = useCallback(() => {
    const node = railRef.current;
    if (!node) return;
    // 2px of slack: sub-pixel layout means scrollLeft rarely lands exactly
    // on the maximum, which would leave the right arrow permanently enabled.
    const maxScroll = node.scrollWidth - node.clientWidth;
    setEdges({ start: node.scrollLeft <= 2, end: node.scrollLeft >= maxScroll - 2 });
  }, []);

  useEffect(() => {
    const node = railRef.current;
    if (!node) return;

    syncEdges();
    node.addEventListener("scroll", syncEdges, { passive: true });

    // The end edge also moves when the rail is resized (a breakpoint change,
    // or the card count changing under a filter), not only when it scrolls.
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncEdges) : null;
    observer?.observe(node);

    return () => {
      node.removeEventListener("scroll", syncEdges);
      observer?.disconnect();
    };
  }, [syncEdges, doctors.length, loading]);

  const scrollByCard = useCallback((direction) => {
    const node = railRef.current;
    if (!node) return;
    const card = node.firstElementChild;
    // One card plus the gap, so a click always lands cleanly on a card edge
    // rather than parking a sliver of the next one on screen.
    const step = card ? card.getBoundingClientRect().width + 20 : node.clientWidth * 0.8;
    const reduced =
      typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollBy({ left: direction * step, behavior: reduced ? "auto" : "smooth" });
  }, []);

  const isEmpty = !loading && doctors.length === 0;

  return (
    <div className="relative mt-10">
      {!isEmpty ? (
        <div className="mb-4 flex items-center justify-end gap-2">
          <RailArrow
            direction={-1}
            disabled={loading || edges.start}
            onClick={() => scrollByCard(-1)}
          />
          <RailArrow direction={1} disabled={loading || edges.end} onClick={() => scrollByCard(1)} />
        </div>
      ) : null}

      {isEmpty ? (
        <EmptyState filtered={filtered} />
      ) : (
        <ul
          ref={railRef}
          // Focusable so the rail can be scrolled with the arrow keys, and
          // labelled because a focusable region needs an accessible name.
          tabIndex={0}
          role="region"
          aria-label="Verified doctors"
          aria-busy={loading}
          className={cn(
            "flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth",
            // Vertical padding inside the scroll container: without it the
            // container's own overflow clips each card's hover lift and its
            // shadow, which reads as the cards being cut off.
            "-mx-1 px-1 py-2",
            "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            "focus-visible:rounded-2xl",
          )}
        >
          {loading
            ? Array.from({ length: 4 }, (_, index) => <DoctorCardSkeleton key={index} />)
            : doctors.map((doctor, index) => (
                <DoctorCard key={doctor.id} doctor={doctor} index={index} />
              ))}
        </ul>
      )}
    </div>
  );
}

function RailArrow({ direction, disabled, onClick }) {
  const Chevron = direction < 0 ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={direction < 0 ? "Scroll to previous doctors" : "Scroll to more doctors"}
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-full border border-border-strong bg-surface text-ink-soft",
        "shadow-[var(--edge-light),var(--shadow-xs)] transition-all duration-150",
        "hover:border-brand/45 hover:bg-brand-soft hover:text-brand",
        "disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-border-strong disabled:hover:bg-surface disabled:hover:text-ink-soft",
      )}
    >
      <Chevron aria-hidden className="size-[18px]" strokeWidth={2.2} />
    </button>
  );
}

/* ------------------------------------------------------------------ *
 * Card
 * ------------------------------------------------------------------ */

const feeFormatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/**
 * Up to two initials from a display name, ignoring the honorific — "Dr.
 * Ananya Deshmukh" gives "AD", not "DA".
 */
function initialsOf(name) {
  const parts = String(name ?? "")
    .replace(/^(dr\.?|prof\.?)\s+/i, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "MD";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}

function DoctorCard({ doctor, index }) {
  const style = specialtyStyle(doctor.specialty);
  const SpecialtyIcon = style.icon;
  const languages = Array.isArray(doctor.languages) ? doctor.languages : [];
  const bookMessage = topDoctors.bookMessage(doctor.name, doctor.specialty);

  return (
    <Reveal
      as="li"
      // Capped at four steps: a card that scrolls into view later should
      // appear immediately, not wait out a stagger it was never part of.
      delay={Math.min(index, 3) * 70}
      className="card card-interactive flex w-[17.5rem] shrink-0 snap-start flex-col p-5 sm:w-[19rem]"
    >
      <div className="flex items-start justify-between gap-3">
        <Avatar doctor={doctor} style={style} Icon={SpecialtyIcon} />

        <span
          className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-bold text-success"
          title="Credentials checked by the MrDocly team"
        >
          <BadgeCheck aria-hidden className="size-3.5" strokeWidth={2.4} />
          Verified
        </span>
      </div>

      <h3 className="mt-4 text-[1.0625rem] font-bold leading-snug text-ink">{doctor.name}</h3>

      <p className="mt-1 text-[13px] font-semibold" style={{ color: style.ink }}>
        {doctor.specialty}
      </p>

      <p className="mt-1 text-[12.5px] text-ink-muted">
        {doctor.experienceYears > 0
          ? `${doctor.experienceYears}+ years experience`
          : "Newly verified on MrDocly"}
        {doctor.city ? ` · ${doctor.city}` : ""}
      </p>

      <Rating rating={doctor.rating} reviewCount={doctor.reviewCount} />

      {languages.length > 0 ? (
        <p className="mt-2.5 flex items-center gap-1.5 text-[12.5px] text-ink-muted">
          <Globe aria-hidden className="size-4 shrink-0 text-ink-faint" strokeWidth={1.8} />
          <span className="truncate">{languages.join(", ")}</span>
        </p>
      ) : null}

      {doctor.nextSlot?.label ? (
        <p className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-[12px] font-semibold text-brand">
          <Clock aria-hidden className="size-3.5 shrink-0" strokeWidth={2.2} />
          Next: {doctor.nextSlot.label}
        </p>
      ) : null}

      {/* `mt-auto` pins the fee row to the bottom of every card regardless of
          how many optional rows above it rendered, so the WhatsApp buttons
          line up across the rail instead of stepping. */}
      <div className="mt-auto flex items-end justify-between gap-3 pt-5">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
            Consultation
          </p>
          <p className="text-[1.0625rem] font-bold tabular-nums text-ink">
            ₹{feeFormatter.format(doctor.consultationFee ?? 0)}
          </p>
        </div>

        <a
          href={whatsappLink(bookMessage)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Book ${doctor.name} on WhatsApp`}
          className="btn btn-whatsapp size-12 shrink-0 rounded-full p-0"
        >
          <WhatsAppGlyph className="size-[22px]" />
        </a>
      </div>
    </Reveal>
  );
}

/**
 * Photo when the product has one, initials when it does not.
 *
 * `onError` is not belt-and-braces: `photoUrl` is whatever the product
 * stored, and a broken or since-deleted URL must degrade to the initials
 * rather than to a browser's broken-image glyph on a page about trust.
 */
function Avatar({ doctor, style, Icon }) {
  const [broken, setBroken] = useState(false);
  const showPhoto = Boolean(doctor.photoUrl) && !broken;

  return (
    <span className="relative shrink-0">
      <span
        className="grid size-[4.5rem] place-items-center overflow-hidden rounded-full ring-1 ring-black/5"
        style={{ backgroundColor: style.soft }}
      >
        {showPhoto ? (
          <img
            src={doctor.photoUrl}
            alt={doctor.name}
            loading="lazy"
            decoding="async"
            onError={() => setBroken(true)}
            className="size-full object-cover"
          />
        ) : (
          <span
            aria-hidden
            className="text-[1.25rem] font-bold tracking-tight"
            style={{ color: style.ink }}
          >
            {initialsOf(doctor.name)}
          </span>
        )}
      </span>

      {/* Solid fill with a white glyph, not the soft tint used behind the
          initials: a tinted badge on a tinted avatar has almost no edge and
          disappears at card size, which is the whole job of this element. */}
      <span
        aria-hidden
        className="absolute -bottom-0.5 -right-0.5 grid size-7 place-items-center rounded-full border-2 border-surface text-white shadow-[var(--shadow-xs)]"
        style={{ backgroundColor: style.ink }}
      >
        <Icon className="size-3.5" strokeWidth={2.4} />
      </span>
    </span>
  );
}

/**
 * Rating, or an honest placeholder.
 *
 * A doctor verified this morning has `rating: null` and no reviews. Showing
 * "0.0 ★ (0)" would read as a bad doctor rather than a new one, and
 * inventing a number is not an option on this section.
 */
function Rating({ rating, reviewCount }) {
  if (typeof rating !== "number") {
    return <p className="mt-2.5 text-[12.5px] text-ink-muted">No reviews yet</p>;
  }

  return (
    <p className="mt-2.5 flex items-center gap-1.5 text-[13px]">
      <Star aria-hidden className="size-4 shrink-0 fill-[#f5a524] text-[#f5a524]" strokeWidth={0} />
      <span className="font-bold tabular-nums text-ink">{rating.toFixed(1)}</span>
      <span className="text-ink-muted">
        ({feeFormatter.format(reviewCount ?? 0)} review{reviewCount === 1 ? "" : "s"})
      </span>
    </p>
  );
}

/** Matches the real card's geometry exactly, so nothing shifts on load. */
function DoctorCardSkeleton() {
  return (
    <li
      aria-hidden
      className="card flex w-[17.5rem] shrink-0 snap-start flex-col gap-3 p-5 sm:w-[19rem]"
    >
      <div className="flex items-start justify-between">
        <span className="size-[4.5rem] animate-pulse rounded-full bg-surface-sunken" />
        <span className="h-6 w-20 animate-pulse rounded-full bg-surface-sunken" />
      </div>
      <span className="mt-1 h-5 w-2/3 animate-pulse rounded bg-surface-sunken" />
      <span className="h-4 w-1/2 animate-pulse rounded bg-surface-sunken" />
      <span className="h-4 w-3/4 animate-pulse rounded bg-surface-sunken" />
      <span className="h-7 w-2/5 animate-pulse rounded-full bg-surface-sunken" />
      <div className="mt-auto flex items-end justify-between pt-4">
        <span className="h-9 w-24 animate-pulse rounded bg-surface-sunken" />
        <span className="size-12 animate-pulse rounded-full bg-surface-sunken" />
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ *
 * Non-happy paths
 * ------------------------------------------------------------------ */

function EmptyState({ filtered }) {
  return (
    <Reveal className="card flex flex-col items-center gap-4 px-6 py-14 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-brand-soft text-brand">
        <Stethoscope aria-hidden className="size-6" strokeWidth={1.8} />
      </span>
      <p className="max-w-[38ch] text-[15px] text-ink-soft">
        {filtered ? topDoctors.states.emptyFiltered : topDoctors.states.empty}
      </p>
    </Reveal>
  );
}

/**
 * The product API is unreachable.
 *
 * Rendered as a calm panel with the page's own primary action still in it,
 * not as an error. A visitor does not care that a second service is down —
 * they came to book, and booking runs over WhatsApp, which does not depend
 * on this section having loaded.
 */
function ErrorState({ onRetry }) {
  return (
    <Reveal className="card mt-10 flex flex-col items-center gap-4 px-6 py-12 text-center">
      <p className="text-[15px] font-semibold text-ink">{topDoctors.states.error}</p>
      <p className="max-w-[42ch] text-[14px] text-ink-soft">{topDoctors.states.errorFallback}</p>

      <div className="mt-2 flex flex-col items-center gap-3 sm:flex-row">
        <a
          href={whatsappLink()}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-whatsapp rounded-2xl"
        >
          <WhatsAppGlyph className="size-5" />
          Book on WhatsApp
        </a>
        <button type="button" onClick={onRetry} className="btn btn-secondary cursor-pointer rounded-2xl">
          <RefreshCw aria-hidden className="size-4" strokeWidth={2.2} />
          {topDoctors.states.errorAction}
        </button>
      </div>
    </Reveal>
  );
}

/** The closing reassurance band under the rail. */
function Assurance() {
  return (
    <Reveal className="mt-10 flex flex-col items-center gap-3 rounded-2xl border border-brand/15 bg-brand-soft px-6 py-5 text-center sm:flex-row sm:justify-center sm:text-left">
      <ShieldCheck aria-hidden className="size-6 shrink-0 text-brand" strokeWidth={2} />
      <p className="text-[14px] leading-relaxed text-ink-soft">
        {topDoctors.assurance.text}{" "}
        <a
          href={topDoctors.assurance.href}
          className="font-semibold text-brand underline decoration-brand/30 underline-offset-4 transition-colors duration-150 hover:text-brand-hover hover:decoration-brand"
        >
          {topDoctors.assurance.linkLabel}
        </a>
      </p>
    </Reveal>
  );
}
