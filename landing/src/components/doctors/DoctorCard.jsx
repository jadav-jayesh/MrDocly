import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Baby, Brain, Clock, Flower2, Globe, HeartPulse, Smile, Sparkles, Star,
  Stethoscope, BadgeCheck,
} from "lucide-react";
import { whatsappLink } from "@/lib/config.js";
import { cn } from "@/lib/cn.js";
import { WhatsAppGlyph } from "@/components/layout/WhatsAppGlyph.jsx";
import { Reveal } from "@/components/ui/Reveal.jsx";
import { topDoctors } from "@/data/content.js";

/** Indian digit grouping for fees and review counts — 1,50,000 not 150,000. */
const feeFormatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/**
 * One verified doctor, as a card.
 *
 * Lifted out of TopDoctors so the homepage rail and the full directory at
 * /doctors render the identical card — two copies of this much markup would
 * drift the first time a field was added, and they show the same people.
 *
 * Every field is treated as nullable because the API genuinely returns nulls:
 * a freshly verified doctor has no rating, no languages and no availability
 * yet. Photos are never invented — `photoUrl` is null for most rows and the
 * fallback is an initials avatar in the specialty's colour, because a stock
 * portrait of someone who is not this doctor would be a lie on a page whose
 * whole claim is verification.
 */

export const SPECIALTY_STYLES = {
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

export function specialtyStyle(name) {
  return SPECIALTY_STYLES[name] ?? SPECIALTY_FALLBACK;
}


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

/**
 * `railWidth` restores the fixed width and snap behaviour the homepage's
 * horizontal scroller needs. Everywhere else — the /doctors grid — the card
 * fills the cell it is given, which is what makes it work at every breakpoint
 * instead of leaving a ragged gap beside every column.
 */
export function DoctorCard({ doctor, index, railWidth = false }) {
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
      className={cn(
        // `relative` anchors the name's stretched overlay below.
        "card card-interactive relative flex w-full flex-col p-5",
        railWidth && "w-[17.5rem] shrink-0 snap-start sm:w-[19rem]",
      )}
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

      <h3 className="mt-4 text-[1.0625rem] font-bold leading-snug text-ink">
        {/* The link is on the name, but its ::after covers the whole card, so
            the entire surface is clickable while the accessible name stays
            "Dr. Ananya Deshmukh" rather than the card's whole contents. The
            WhatsApp button sits above it on z-10 and keeps its own target. */}
        <Link
          to={`/doctors/${doctor.id}`}
          // Handed to the profile so arriving from a card paints immediately
          // instead of showing a skeleton for data already on screen.
          state={{ doctor }}
          className="rounded-sm after:absolute after:inset-0 after:content-[''] hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          {doctor.name}
        </Link>
      </h3>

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
          // Above the name's stretched overlay, or the card's link would
          // swallow every tap on this button.
          className="btn btn-whatsapp relative z-10 size-12 shrink-0 rounded-full p-0"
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
export function Avatar({ doctor, style, Icon, size = "size-[4.5rem]", initialsClass = "text-[1.25rem]", badgeClass = "size-7", badgeIconClass = "size-3.5" }) {
  const [broken, setBroken] = useState(false);
  const showPhoto = Boolean(doctor.photoUrl) && !broken;

  return (
    // `w-fit self-start` matters in a column flex parent (the profile header on
    // mobile): without it this span stretches the full row width and the
    // absolutely-positioned specialty badge lands at the far right, detached
    // from the face it belongs to.
    <span className="relative w-fit shrink-0 self-start">
      <span
        className={cn("grid place-items-center overflow-hidden rounded-full ring-1 ring-black/5", size)}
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
            className={cn("font-bold tracking-tight", initialsClass)}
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
        className={cn(
          "absolute -bottom-0.5 -right-0.5 grid place-items-center rounded-full border-2 border-surface text-white shadow-[var(--shadow-xs)]",
          badgeClass,
        )}
        style={{ backgroundColor: style.ink }}
      >
        <Icon className={badgeIconClass} strokeWidth={2.4} />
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

export function DoctorCardSkeleton({ railWidth = false }) {
  return (
    <li
      aria-hidden
      className={cn(
        "card flex w-full flex-col gap-3 p-5",
        railWidth && "w-[17.5rem] shrink-0 snap-start sm:w-[19rem]",
      )}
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

