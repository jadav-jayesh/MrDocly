import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BellRing, CalendarCheck, Globe, Headset, Play, ShieldCheck, Timer } from "lucide-react";
import {
  doctorDashboard,
  doctorFinalCta,
  doctorFooter,
  doctorHero,
  doctorHowItWorks,
  doctorTestimonials,
  doctorTrust,
} from "@/data/doctor-content.js";
import { WhatsAppGlyph } from "@/components/layout/WhatsAppGlyph.jsx";
import { CheckDot, DoctorLogo, Stars } from "./DoctorBrand.jsx";
import { DashboardMock } from "./DashboardMock.jsx";
import { HeroVisual } from "./HeroVisual.jsx";
import { usePlatformStats } from "@/hooks/use-platform-stats.js";

/* ------------------------------------------------------------------ hero */

export function DoctorHero() {
  const { proof } = doctorHero;

  // 0.68 : 1 — the reference's own split (its copy column is 37.7% of the
  // measure), and the hero only takes it from 1400px up.
  //
  // 1400, not Tailwind's 1280: the split has to leave both columns enough
  // width to be drawn at the size they are written for. The portal is at
  // full complexity — a seven-column table, a five-tile counter row and two
  // summary panels — and scales off its own width (see HeroVisual), so at
  // 1280 it lands on its 8px type floor; the copy column, meanwhile, drops
  // to 220px a cell and breaks each feature's authored two lines into three.
  // Both clear at 1400. Below it the copy stacks above the composition and
  // each gets the full measure.
  return (
    <section className="doc-container grid items-start gap-10 pb-6 pt-8 min-[1400px]:grid-cols-[minmax(0,0.68fr)_minmax(0,1fr)] min-[1400px]:gap-10 min-[1400px]:pb-12 min-[1400px]:pt-10">
      <div>
        <p className="doc-pill">{doctorHero.pill}</p>

        <h1 className="doc-h1 mt-5">
          {doctorHero.headingLines.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
          <span className="block text-[var(--mr-green)]">{doctorHero.headingAccent}</span>
        </h1>

        <hr className="mt-7 border-0 border-t border-[var(--mr-border)]" />

        {/* The 2×2 grid the reference draws under the rule. Each body's two
            lines are authored, not wrapped — see `doctorHero.features`. */}
        <ul className="mt-6 grid gap-x-6 gap-y-5 sm:grid-cols-2">
          {doctorHero.features.map((feature) => (
            <li key={feature.title} className="flex items-start gap-3">
              <img
                src={feature.icon}
                alt=""
                width={64}
                height={64}
                loading="eager"
                decoding="async"
                className="size-10 shrink-0 rounded-[0.75rem] bg-[#EAF7EF] p-2"
              />
              <span className="min-w-0">
                <span className="block text-[0.875rem] font-bold leading-snug text-[var(--mr-navy)]">
                  {feature.title}
                </span>
                <span className="mt-1 block text-[0.8125rem] leading-[1.55] text-[var(--mr-slate)]">
                  {feature.body.map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
                </span>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-7 flex flex-wrap gap-3">
          <a href={doctorHero.primaryCta.href} className="doc-btn doc-btn-primary">
            <WhatsAppGlyph className="size-[18px]" />
            {doctorHero.primaryCta.label}
          </a>
          <a href={doctorHero.secondaryCta.href} className="doc-btn doc-btn-outline">
            {doctorHero.secondaryCta.label}
            <span className="grid size-6 place-items-center rounded-full border border-[var(--mr-green)] text-[var(--mr-green)]">
              <Play aria-hidden className="size-3 translate-x-px fill-current" />
            </span>
          </a>
        </div>

        <div className="mt-7 flex items-center gap-3.5">
          <span className="flex -space-x-2.5">
            {proof.avatars.map((avatar) => (
              <img
                key={avatar.src}
                src={avatar.src}
                alt={avatar.alt}
                width={104}
                height={104}
                loading="lazy"
                decoding="async"
                className="size-9 rounded-full border-2 border-white bg-[#E7EAEC] object-cover"
              />
            ))}
          </span>
          <span>
            <span className="block text-[0.8125rem] leading-snug text-[var(--mr-slate)]">
              {proof.lines[0]}
              <br />
              {proof.lines[1]}
            </span>
            <Stars
              count={proof.rating}
              label={`Rated ${proof.rating} out of 5 by doctors`}
              className="mt-1 size-[13px]"
            />
          </span>
        </div>
      </div>

      <HeroVisual />
    </section>
  );
}

/* ------------------------------------------------------------ trust strip */

export function DoctorTrustStrip() {
  return (
    <section className="doc-container">
      <ul className="grid gap-y-7 rounded-[var(--mr-radius-lg)] bg-[#F7F9F8] px-6 py-7 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:px-2">
        {doctorTrust.map((item, index) => (
          <li
            key={item.title}
            className={[
              "flex items-start gap-3.5 lg:px-6",
              index > 0 && "lg:border-l lg:border-[var(--mr-border)]",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <img
              src={item.icon}
              alt=""
              width={64}
              height={64}
              loading="lazy"
              decoding="async"
              className="size-11 shrink-0 rounded-full bg-white p-2 shadow-[0_4px_12px_rgb(15_23_42/0.06)]"
            />
            <span>
              <span className="block text-[0.9375rem] font-bold text-[var(--mr-navy)]">{item.title}</span>
              <span className="mt-0.5 block text-[0.8125rem] leading-snug text-[var(--mr-slate)]">
                {item.body}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* -------------------------------------------------------------- dashboard */

export function DoctorDashboardSection() {
  return (
    <section id="pricing" className="doc-container doc-section scroll-mt-24">
      {/* 1.5 : 1, the reference's own split — the portal is the argument in
          this section and the copy is the caption, not the other way round. */}
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-12">
        <DashboardMock />

        <div>
          <p className="doc-kicker">{doctorDashboard.kicker}</p>
          <h2 className="doc-h2 mt-3">
            {doctorDashboard.headingLines.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </h2>
          <p className="doc-lede mt-4 max-w-[48ch]">{doctorDashboard.lede}</p>

          <ul className="mt-7 flex flex-col gap-3.5">
            {doctorDashboard.checks.map((check) => (
              <li key={check} className="flex items-center gap-3 text-[0.9375rem] text-[var(--mr-navy)]">
                <CheckDot />
                {check}
              </li>
            ))}
          </ul>

          <a href={doctorDashboard.cta.href} className="doc-btn doc-btn-primary mt-8">
            {doctorDashboard.cta.label}
            <ArrowRight aria-hidden className="size-[18px]" />
          </a>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ how it works */

export function DoctorHowItWorks() {
  return (
    <section id="how-it-works" className="doc-container doc-section scroll-mt-24">
      <div className="flex flex-col items-start gap-5 lg:flex-row lg:items-center lg:gap-8">
        <p className="doc-pill shrink-0">{doctorHowItWorks.pill}</p>
        <h2 className="doc-h2 lg:flex-1 lg:text-center lg:text-[2.25rem]">
          {doctorHowItWorks.heading}
        </h2>
        {/* Balances the pill so the heading sits optically centred between
            them on wide screens, as the reference draws it. */}
        <span aria-hidden className="hidden w-[7.5rem] shrink-0 lg:block" />
      </div>

      <ol className="mt-12 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))] lg:gap-0">
        {doctorHowItWorks.steps.map((step, index) => (
          <li key={step.lines.join(" ")} className="flex flex-col items-center text-center lg:relative">
            {index > 0 ? (
              <span
                aria-hidden
                className="absolute left-0 top-[2.25rem] hidden w-full -translate-x-1/2 items-center justify-center lg:flex"
              >
                <StepArrow />
              </span>
            ) : null}

            <img
              src={step.art}
              alt=""
              width={64}
              height={64}
              loading="lazy"
              decoding="async"
              className="relative size-[4.5rem] rounded-full bg-white shadow-[0_8px_24px_rgb(15_23_42/0.08)]"
            />
            <span className="mt-4 grid size-5 place-items-center rounded-full bg-[var(--mr-mint)] text-[0.6875rem] font-bold text-[var(--mr-green-ink)]">
              {index + 1}
            </span>
            <span className="mt-3 text-[0.9375rem] leading-snug text-[var(--mr-navy)]">
              {step.lines[0]}
              <br />
              {step.lines[1]}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function StepArrow() {
  return (
    <svg viewBox="0 0 48 12" fill="none" className="h-3 w-12 text-[#B7C3BD]">
      <path
        d="M0 6h44m0 0-5-4.5M44 6l-5 4.5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ----------------------------------------------------------- social proof */

/**
 * Testimonials and the closing CTA share one mint band, exactly as the
 * reference draws them — the CTA card sits inside the band rather than on the
 * page ground, which is what visually binds the two into a single closing
 * argument. They are separate `<section>`s inside it so the document outline
 * still has two entries.
 */
export function DoctorClosing() {
  return (
    <div className="doc-container pb-14">
      <div className="rounded-[var(--mr-radius-lg)] bg-[#ECF6F1] px-5 py-10 sm:px-8 lg:px-10 lg:py-14">
        <Testimonials />
        <FinalCta />
      </div>
    </div>
  );
}

/**
 * Doctors vouching for MrDocly, in their own words.
 *
 * Every quote is a real PlatformReview whose author ticked the consent box —
 * name, specialty, city and photo all come from their own verified profile.
 * The three invented doctors this replaced ("Dr. Priya Shah", stock portrait)
 * were the least defensible thing on a site that sells verification.
 *
 * One fetch feeds both halves: the stats on the left and the quotes on the
 * right come from the same response, so the section cannot show an average
 * built from data the quotes contradict.
 */
function Testimonials() {
  const stats = usePlatformStats();
  const quotes = stats?.testimonials ?? [];

  return (
    <section aria-labelledby="doctor-testimonials" className="grid gap-10 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,2fr)] lg:gap-12">
      <div>
        <h2 id="doctor-testimonials" className="doc-h2 text-[1.75rem] lg:text-[2rem]">
          {doctorTestimonials.headingLines.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </h2>
        <p className="doc-lede mt-4 text-[0.9375rem]">{doctorTestimonials.lede}</p>

        <PlatformStats stats={stats} />
      </div>

      {/* Real quotes first, product claims filling whatever is left. A doctor
          opting in replaces one card rather than adding a fourth, so the grid
          is always three wide and gets more real as the roster grows. */}
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {quotes.map((item) => (
          <li key={item.id} className="doc-card flex flex-col p-5">
            <QuoteGlyph />
            <blockquote className="mt-3 flex-1 text-[0.9375rem] leading-relaxed text-[var(--mr-slate)]">
              {item.quote}
            </blockquote>
            <figcaption className="mt-6 flex items-center gap-3">
              <QuoteAvatar name={item.name} photoUrl={item.photoUrl} />
              <span>
                <span className="block text-[0.875rem] font-bold text-[var(--mr-navy)]">{item.name}</span>
                <span className="block text-[0.8125rem] text-[var(--mr-slate)]">
                  {[item.specialty, item.city].filter(Boolean).join(", ")}
                </span>
              </span>
            </figcaption>
          </li>
        ))}

        {doctorTestimonials.fallbackCards.slice(0, Math.max(0, 3 - quotes.length)).map((card) => (
          <ClaimCard key={card.title} card={card} />
        ))}
      </ul>
    </section>
  );
}

/**
 * The two numbers under the heading, live.
 *
 * Each one renders only when the product is willing to publish it — a null
 * means too few responses to state honestly, and the row simply carries one
 * stat, or none. That is the deliberate trade: a marketing page that shows
 * less rather than a page that claims more than it can show.
 */
function PlatformStats({ stats }) {
  const copy = doctorTestimonials.stats;

  const hasRating = typeof stats?.averageRating === "number";
  const hasDoctors = typeof stats?.doctorCount === "number";
  if (!hasRating && !hasDoctors) return null;

  return (
    <dl className="mt-8 flex gap-10">
      {hasRating ? (
        <div>
          <dd className="text-[1.75rem] font-extrabold leading-none tracking-[-0.03em] text-[var(--mr-navy)]">
            {stats.averageRating.toFixed(1)}
            <span className="text-[0.6em] font-bold text-[var(--mr-slate)]">{copy.rating.scale}</span>
          </dd>
          <dt className="mt-2 text-[0.8125rem] text-[var(--mr-slate)]">{copy.rating.label}</dt>
          <Stars
            // Rounded for the glyphs, exact in the label: five outlines cannot
            // show 4.8, but a screen reader can hear it.
            count={Math.round(stats.averageRating)}
            label={`Rated ${stats.averageRating.toFixed(1)} out of 5 by doctors`}
            className="mt-1.5 size-[13px]"
          />
          <p className="mt-1 text-[0.75rem] text-[var(--mr-slate)]">
            {copy.ratingCaption(stats.ratingCount)}
          </p>
        </div>
      ) : null}

      {hasDoctors ? (
        <div>
          <dd className="text-[1.75rem] font-extrabold leading-none tracking-[-0.03em] text-[var(--mr-navy)]">
            {new Intl.NumberFormat("en-IN").format(stats.doctorCount)}
          </dd>
          <dt className="mt-2 text-[0.8125rem] text-[var(--mr-slate)]">{copy.doctors.label}</dt>
        </div>
      ) : null}
    </dl>
  );
}

/**
 * A quoted doctor's face. Their real uploaded photo when there is one, their
 * initials when there is not — the same rule the patient-facing doctor cards
 * follow, and for the same reason: a stock portrait of someone who is not
 * this doctor is a lie on a page about verification.
 */
const CLAIM_ICONS = { BellRing, CalendarCheck, ShieldCheck };

/**
 * A product claim, holding a slot no doctor has filled yet.
 *
 * Deliberately not shaped like a quote: an icon instead of a quotation mark,
 * a title instead of a name, and no face. A visitor should be able to tell at
 * a glance that nobody is being quoted here — that legibility is the reason
 * this is safe to ship where invented testimonials were not.
 */
function ClaimCard({ card }) {
  const Icon = CLAIM_ICONS[card.icon] ?? ShieldCheck;

  return (
    <li className="doc-card flex flex-col p-5">
      <span className="grid size-9 place-items-center rounded-full bg-[var(--mr-teal)]/10 text-[var(--mr-teal)]">
        <Icon className="size-[18px]" strokeWidth={2} aria-hidden />
      </span>
      <p className="mt-4 text-[0.9375rem] font-bold text-[var(--mr-navy)]">{card.title}</p>
      <p className="mt-2 flex-1 text-[0.9375rem] leading-relaxed text-[var(--mr-slate)]">{card.body}</p>
    </li>
  );
}

function QuoteAvatar({ name, photoUrl }) {
  const [broken, setBroken] = useState(false);

  if (photoUrl && !broken) {
    return (
      <img
        src={photoUrl}
        alt=""
        width={128}
        height={128}
        loading="lazy"
        decoding="async"
        onError={() => setBroken(true)}
        className="size-10 shrink-0 rounded-full bg-[#EDEFF1] object-cover"
      />
    );
  }

  const initials = String(name ?? "")
    .replace(/^(dr\.?|prof\.?)\s+/i, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <span
      aria-hidden
      className="grid size-10 shrink-0 place-items-center rounded-full bg-[#EDEFF1] text-[0.8125rem] font-bold text-[var(--mr-navy)]"
    >
      {initials || "MD"}
    </span>
  );
}

function QuoteGlyph() {
  return (
    <svg viewBox="0 0 24 18" aria-hidden className="h-4 w-[22px] fill-[var(--mr-green)]">
      <path d="M0 18V9.6C0 4.3 3 .9 8 0l.9 2.9C6.2 3.8 4.7 5.4 4.6 7.6H8V18H0Zm14 0V9.6c0-5.3 3-8.7 8-9.6l.9 2.9c-2.7.9-4.2 2.5-4.3 4.7H22V18h-8Z" />
    </svg>
  );
}

/* ------------------------------------------------------------- final CTA */

const CTA_ICONS = { globe: Globe, clock: Timer, headset: Headset };

function FinalCta() {
  return (
    <section
      id="contact"
      aria-labelledby="doctor-final-cta"
      /* 20rem is the width the two buttons need side by side, which is how the
         reference draws them; below that the column would silently stack them. */
      className="doc-card mt-10 grid scroll-mt-24 gap-10 rounded-[var(--mr-radius-lg)] px-6 py-9 lg:mt-14 lg:grid-cols-[minmax(20rem,0.85fr)_minmax(0,2fr)] lg:items-center lg:gap-6 lg:px-10 lg:py-11"
    >
      <div>
        <h2 id="doctor-final-cta" className="doc-h2 text-[1.75rem] lg:text-[2rem]">
          {doctorFinalCta.headingLines.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </h2>
        <p className="doc-lede mt-4 text-[0.9375rem]">{doctorFinalCta.lede}</p>

        {/* Tighter horizontal padding than the hero's pair: the reference
            keeps both of these on one line inside a ~340px column, and the
            hero's 1.5rem inset is what pushed "Book a demo" onto its own. */}
        <div className="mt-7 flex flex-wrap gap-3">
          <a href={doctorFinalCta.primaryCta.href} className="doc-btn doc-btn-primary px-4">
            <WhatsAppGlyph className="size-[18px]" />
            {doctorFinalCta.primaryCta.label}
          </a>
          {/* A router Link now, not an anchor: this pointed at #contact, an
              id no page defined, so the button did nothing at all. */}
          <Link to={doctorFinalCta.secondaryCta.to} className="doc-btn doc-btn-outline px-4">
            {doctorFinalCta.secondaryCta.label}
          </Link>
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4 lg:gap-0">
        {doctorFinalCta.features.map((feature, index) => {
          const Icon = CTA_ICONS[feature.icon];
          return (
            <li
              key={feature.title}
              className={[
                "flex flex-col items-center text-center lg:px-1.5",
                index > 0 && "lg:border-l lg:border-[var(--mr-border)]",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <span className="grid size-11 place-items-center rounded-full bg-[#F4F7F5] text-[var(--mr-green)]">
                {Icon ? (
                  <Icon aria-hidden className="size-[22px]" strokeWidth={1.9} />
                ) : (
                  <WhatsAppGlyph className="size-[22px]" />
                )}
              </span>
              {/* Two lines' worth of room whether or not a title needs it —
                  the longest title wraps at most desktop widths, and without
                  a floor its neighbours' bodies sit a line higher and the row
                  reads as four unrelated items rather than one set. */}
              <span className="mt-3 text-[0.75rem] font-bold text-[var(--mr-navy)] lg:flex lg:min-h-[2.6em] lg:items-center">
                {feature.title}
              </span>
              <span className="mt-1 max-w-[20ch] text-[0.75rem] leading-snug text-[var(--mr-slate)]">
                {feature.body}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------------------------------------------------------------- footer */

export function DoctorFooter() {
  return (
    <footer className="border-t border-[var(--mr-border)] bg-white">
      <div className="doc-container flex flex-col items-center gap-5 py-7 text-center md:flex-row md:justify-between md:text-left">
        <DoctorLogo textClassName="text-[1.0625rem]" />

        <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-x-7 gap-y-2">
          {/* `to` is an in-app route (the legal pages) and must not reload
              the SPA; `href` stays for anything genuinely external. */}
          {doctorFooter.links.map((link) => {
            const className =
              "text-[0.8125rem] text-[var(--mr-slate)] transition-colors duration-200 hover:text-[var(--mr-green-ink)]";
            return link.to ? (
              <Link key={link.label} to={link.to} className={className}>
                {link.label}
              </Link>
            ) : (
              <a key={link.label} href={link.href} className={className}>
                {link.label}
              </a>
            );
          })}
        </nav>

        <p className="text-[0.8125rem] text-[var(--mr-slate)]">
          {doctorFooter.madeWith[0]}{" "}
          <span aria-label="love" role="img" className="text-[#EF4444]">
            ♥
          </span>{" "}
          {doctorFooter.madeWith[1]}
        </p>
      </div>
    </footer>
  );
}
