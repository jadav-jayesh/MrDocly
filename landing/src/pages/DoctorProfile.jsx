import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft, BadgeCheck, BellRing, CalendarDays, Clock, Globe, GraduationCap,
  MapPin, RefreshCw, ShieldCheck, Star, Stethoscope, Zap,
} from "lucide-react";
import { Header } from "@/components/layout/Header.jsx";
import { Footer } from "@/components/layout/Footer.jsx";
import { MobileCtaBar } from "@/components/layout/MobileCtaBar.jsx";
import { WhatsAppGlyph } from "@/components/layout/WhatsAppGlyph.jsx";
import { Avatar, DoctorCard, DoctorCardSkeleton, specialtyStyle } from "@/components/doctors/DoctorCard.jsx";
import { listDoctors } from "@/lib/api.js";
import { whatsappLink } from "@/lib/config.js";
import { doctorProfile as copy } from "@/data/content.js";

/**
 * One verified doctor, in full, at /doctors/:id.
 *
 * Reached by clicking any card — on the homepage rail or in the directory —
 * which previously had only the WhatsApp button and no way to read more
 * before committing to a message.
 *
 * There is no single-doctor endpoint, and this page does not add one: it
 * fetches the same `/api/doctors` list the directory already lives on and
 * picks the id out of it. The list is small (verified doctors on one
 * platform), the response is cached by the CDN for everyone, and a new public
 * route is a new thing to secure, cache and keep in step with `PUBLIC_SELECT`.
 * That one list also feeds the "more doctors in this specialty" rail below,
 * which is the second reason not to fetch a single row. If the roster ever
 * outgrows one response, this is the place to revisit — the fix is a
 * `/api/doctors/:id` route plus a `?specialty=` call, not a rewrite.
 *
 * Arriving from a card carries the doctor in router state, so the profile
 * paints immediately while the list arrives behind it for the rail.
 *
 * Same three rules as the rail and the directory: it must still convert when
 * the API is unreachable (WhatsApp is always one tap away), nothing throws on
 * a null field, and no photo is invented for a doctor who has not uploaded
 * one.
 */
export default function DoctorProfile() {
  const { id } = useParams();
  const location = useLocation();

  // Only trust the handed-over doctor if it is the one this URL asks for —
  // Back/Forward can replay a state object from a different card.
  const preloaded = location.state?.doctor?.id === id ? location.state.doctor : null;

  const [doctors, setDoctors] = useState([]);
  // loading | ready | error — describes the LIST. Whether this particular id
  // exists is a separate question answered below, because "the roster loaded
  // and this doctor is not on it" deserves different words from "the roster
  // would not load".
  const [status, setStatus] = useState("loading");
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    setStatus("loading");

    listDoctors(undefined, { signal: controller.signal })
      .then((result) => {
        if (cancelled) return;
        if (!result.ok || !Array.isArray(result.data?.doctors)) {
          setStatus("error");
          return;
        }
        setDoctors(result.data.doctors);
        setStatus("ready");
      })
      .catch((error) => {
        // AbortError is this effect cleaning up after itself, not a failure.
        if (!cancelled && error.name !== "AbortError") setStatus("error");
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [reloadToken]);

  const fetched = doctors.find((row) => row.id === id) ?? null;
  // The fetched row wins once it exists: router state is a snapshot from
  // whenever that card rendered, and a fee or a next slot may have moved since.
  const doctor = fetched ?? preloaded;

  const related = useMemo(() => {
    if (!doctor) return [];
    const others = doctors.filter((row) => row.id !== doctor.id);
    const sameSpecialty = others.filter((row) => row.specialty === doctor.specialty);
    // Topped up with other specialties when this one is thin — early on, most
    // specialties have exactly one verified doctor.
    const rest = others.filter((row) => row.specialty !== doctor.specialty);
    return [...sameSpecialty, ...rest].slice(0, 3);
  }, [doctors, doctor]);

  useEffect(() => {
    document.title = doctor ? `${doctor.name} — MrDocly` : "Doctor — MrDocly";
  }, [doctor]);

  // A doctor handed over by a card is shown at once; only a cold load waits.
  const showSkeleton = !doctor && status === "loading";
  const missing = !doctor && status === "ready";

  return (
    <>
      <Header />

      <main className="bg-surface-sunken/40 pt-16 lg:pt-[4.5rem]">
        <div className="container-page py-8 lg:py-12">
          <Link
            to="/doctors"
            className="inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-ink-soft transition-colors hover:text-brand"
          >
            <ArrowLeft aria-hidden className="size-4" />
            {copy.back}
          </Link>

          <div className="mt-6">
            {showSkeleton ? <ProfileSkeleton /> : null}
            {status === "error" && !doctor ? (
              <ErrorState onRetry={() => setReloadToken((n) => n + 1)} />
            ) : null}
            {missing ? <NotFoundState /> : null}
            {doctor ? <Profile doctor={doctor} related={related} listLoading={status === "loading"} /> : null}
          </div>
        </div>
      </main>

      <Footer />
      <MobileCtaBar />
    </>
  );
}

function Profile({ doctor, related, listLoading }) {
  const style = specialtyStyle(doctor.specialty);
  const SpecialtyIcon = style.icon;
  const languages = Array.isArray(doctor.languages) ? doctor.languages : [];

  return (
    <>
      {/* Three grid children rather than a left column and an aside, so source
          order and desktop placement can differ: on a phone the price and the
          button must come straight after the doctor, not after an explainer —
          nesting them in a left column would have buried them at the bottom.
          On `lg` the explicit row/column placement puts the panel back beside
          the identity card, where it sticks while the rest scrolls. */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20.5rem]">
        <div className="lg:col-start-1 lg:row-start-1">
          <IdentityCard doctor={doctor} style={style} Icon={SpecialtyIcon} languages={languages} />
        </div>

        {/* Spans both rows and stretches: the container is `items-start`, so
            without this the wrapper would be exactly as tall as the panel and
            `position: sticky` inside it would have no distance to travel. */}
        <div className="lg:col-start-2 lg:row-span-2 lg:self-stretch">
          <BookingPanel doctor={doctor} />
        </div>

        <div className="lg:col-start-1 lg:row-start-2">
          <BookingSteps />
        </div>
      </div>

      {related.length > 0 || listLoading ? (
        <section className="mt-12">
          <h2 className="font-display text-[1.375rem] leading-tight text-ink">
            {related.every((row) => row.specialty === doctor.specialty)
              ? copy.relatedHeading(doctor.specialty)
              : copy.relatedFallbackHeading}
          </h2>
          <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {listLoading && related.length === 0
              ? [0, 1, 2].map((n) => <DoctorCardSkeleton key={n} />)
              : related.map((row, index) => <DoctorCard key={row.id} doctor={row} index={index} />)}
          </ul>
        </section>
      ) : null}
    </>
  );
}

function IdentityCard({ doctor, style, Icon, languages }) {
  const facts = [
    { icon: GraduationCap, value: doctor.qualification },
    { icon: MapPin, value: [doctor.clinicName, doctor.city].filter(Boolean).join(", ") || null },
    { icon: Globe, value: languages.length > 0 ? languages.join(", ") : null },
    // Every field on this API is genuinely nullable — a freshly verified
    // doctor has no clinic and no languages yet — so a row with nothing
    // behind it is dropped rather than printed as an em dash.
  ].filter((row) => row.value);

  return (
    <article className="card overflow-hidden">
      {/* The specialty's own colour, as a band rather than a wash: it tells
          you what kind of doctor this is before you read a word, without
          tinting text that has to stay legible. */}
      <div aria-hidden className="h-1.5 w-full" style={{ backgroundColor: style.ink }} />

      <div className="p-6 sm:p-8">
        <header className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <Avatar
            doctor={doctor}
            style={style}
            Icon={Icon}
            size="size-[6.5rem]"
            initialsClass="text-[1.75rem]"
            badgeClass="size-9"
            badgeIconClass="size-4.5"
          />

          <div className="min-w-0 flex-1">
            <span
              className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-bold text-success"
              title="Credentials checked by the MrDocly team"
            >
              <BadgeCheck aria-hidden className="size-3.5" strokeWidth={2.4} />
              {copy.verified}
            </span>

            <h1 className="font-display mt-3 text-[clamp(1.5rem,1.2rem+1.4vw,2.125rem)] leading-[1.15] text-ink">
              {doctor.name}
            </h1>

            <p className="mt-1.5 text-[0.9375rem] font-semibold" style={{ color: style.ink }}>
              {doctor.specialty}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Rating rating={doctor.rating} reviewCount={doctor.reviewCount} />
              <span className="text-[13.5px] text-ink-muted">
                {copy.experience(doctor.experienceYears ?? 0)}
              </span>
            </div>
          </div>
        </header>

        {facts.length > 0 ? (
          <dl className="mt-7 grid gap-x-8 gap-y-3.5 border-t border-border pt-6 sm:grid-cols-2">
            {facts.map((fact) => (
              <div key={fact.value} className="flex items-start gap-2.5">
                <fact.icon aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-faint" strokeWidth={1.8} />
                <dd className="text-[13.5px] leading-relaxed text-ink-soft">{fact.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </article>
  );
}

/**
 * Fee, CTA and the three promises that make tapping it feel safe.
 *
 * Sticky on desktop because the page below it scrolls — a price and a button
 * that leave the screen are a price and a button nobody acts on.
 */
function BookingPanel({ doctor }) {
  const bookHref = whatsappLink(copy.bookMessage(doctor.name, doctor.specialty));
  const fee = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(doctor.consultationFee ?? 0);

  return (
    <aside className="card p-6 lg:sticky lg:top-24">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
        {copy.feeLabel}
      </p>
      <p className="mt-1 text-[2rem] font-bold leading-none tabular-nums text-ink">₹{fee}</p>

      {doctor.nextSlot?.label ? (
        <p className="mt-4 flex items-center gap-1.5 rounded-xl bg-brand-soft px-3 py-2.5 text-[13px] font-semibold text-brand">
          <Clock aria-hidden className="size-4 shrink-0" strokeWidth={2.2} />
          {copy.labels.nextSlot}: {doctor.nextSlot.label}
        </p>
      ) : null}

      <a
        href={bookHref}
        target="_blank"
        rel="noopener noreferrer"
        data-primary-cta
        className="btn btn-whatsapp mt-5 h-12 w-full justify-center gap-2 text-[15px]"
      >
        <WhatsAppGlyph className="size-5" />
        {copy.bookLabel}
      </a>

      <p className="mt-3 text-center text-[12.5px] text-ink-muted">{copy.bookHint}</p>

      <ul className="mt-6 space-y-3 border-t border-border pt-5">
        {[
          { icon: ShieldCheck, text: copy.assurances.verified },
          { icon: Zap, text: copy.assurances.instant },
          { icon: BellRing, text: copy.assurances.reminders },
        ].map((item) => (
          <li key={item.text} className="flex items-start gap-2.5 text-[13px] text-ink-soft">
            <item.icon aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" strokeWidth={2} />
            {item.text}
          </li>
        ))}
      </ul>
    </aside>
  );
}

/**
 * What happens after the button is tapped.
 *
 * Four of the six steps the homepage already explains — the two this page's
 * visitor has effectively done (starting a chat, being matched to a
 * specialist) are dropped, because they picked this doctor themselves.
 */
function BookingSteps() {
  const icons = [WhatsAppGlyph, CalendarDays, BadgeCheck, BellRing];

  return (
    <section className="card p-6 sm:p-8">
      <h2 className="font-display text-[1.25rem] leading-tight text-ink">{copy.stepsHeading}</h2>
      <ol className="mt-6 grid gap-6 sm:grid-cols-2">
        {copy.steps.map((step, index) => {
          const Icon = icons[index];
          return (
            <li key={step.title} className="flex gap-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                <Icon className="size-4" strokeWidth={2} />
              </span>
              <div className="min-w-0">
                <p className="text-[13.5px] font-bold text-ink">{step.title}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">{step.body}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Shares the card's wording: a doctor verified this morning is new, not bad. */
function Rating({ rating, reviewCount }) {
  if (typeof rating !== "number") {
    return <span className="text-[13.5px] text-ink-muted">{copy.noReviews}</span>;
  }

  const formatted = new Intl.NumberFormat("en-IN").format(reviewCount ?? 0);

  return (
    <span className="flex items-center gap-1.5 text-[14px]">
      <Star aria-hidden className="size-4 shrink-0 fill-[#f5a524] text-[#f5a524]" strokeWidth={0} />
      <span className="font-bold tabular-nums text-ink">{rating.toFixed(1)}</span>
      <span className="text-ink-muted">
        ({formatted} review{reviewCount === 1 ? "" : "s"})
      </span>
    </span>
  );
}

/** Mirrors the real layout's geometry so nothing jumps when the data lands. */
function ProfileSkeleton() {
  return (
    <div aria-hidden className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20.5rem]">
      <div className="card p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row">
          <span className="size-[6.5rem] shrink-0 animate-pulse rounded-full bg-surface-sunken" />
          <div className="flex-1 space-y-3">
            <span className="block h-6 w-32 animate-pulse rounded-full bg-surface-sunken" />
            <span className="block h-8 w-2/3 animate-pulse rounded bg-surface-sunken" />
            <span className="block h-4 w-1/2 animate-pulse rounded bg-surface-sunken" />
          </div>
        </div>
        <div className="mt-7 grid gap-3.5 border-t border-border pt-6 sm:grid-cols-2">
          {[0, 1, 2].map((n) => (
            <span key={n} className="block h-5 animate-pulse rounded bg-surface-sunken" />
          ))}
        </div>
      </div>
      <div className="card space-y-4 p-6">
        <span className="block h-4 w-24 animate-pulse rounded bg-surface-sunken" />
        <span className="block h-9 w-32 animate-pulse rounded bg-surface-sunken" />
        <span className="block h-12 w-full animate-pulse rounded-full bg-surface-sunken" />
      </div>
    </div>
  );
}

/**
 * The list loaded and this id was not in it — an unverified, deactivated or
 * mistyped doctor. No retry button: repeating a request that succeeded would
 * not change the answer.
 */
function NotFoundState() {
  return (
    <div className="card mx-auto max-w-[42rem] px-6 py-14 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-surface-sunken">
        <Stethoscope aria-hidden className="size-6 text-ink-faint" strokeWidth={1.8} />
      </span>
      <p className="mt-4 text-[1.0625rem] font-bold text-ink">{copy.states.notFound}</p>
      <p className="mx-auto mt-2 max-w-[42ch] text-[14px] text-ink-muted">{copy.states.notFoundHint}</p>
      <Link to="/doctors" className="btn btn-primary mt-6 h-11 px-5">
        {copy.states.notFoundAction}
      </Link>
    </div>
  );
}

/**
 * The API is unreachable. WhatsApp still is, and it is the only thing on this
 * page that actually books an appointment — so the failure offers it rather
 * than leaving a dead end.
 */
function ErrorState({ onRetry }) {
  return (
    <div className="card mx-auto max-w-[42rem] px-6 py-14 text-center">
      <p className="text-[1.0625rem] font-bold text-ink">{copy.states.error}</p>
      <p className="mx-auto mt-2 max-w-[42ch] text-[14px] text-ink-muted">{copy.states.errorFallback}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={onRetry} className="btn btn-secondary h-11 gap-2 px-5">
          <RefreshCw aria-hidden className="size-4" />
          {copy.states.errorAction}
        </button>
        <a
          href={whatsappLink(copy.states.askMessage)}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-whatsapp h-11 gap-2 px-5"
        >
          <WhatsAppGlyph className="size-[18px]" />
          {copy.states.ask}
        </a>
      </div>
    </div>
  );
}
