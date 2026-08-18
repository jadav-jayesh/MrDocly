import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, RefreshCw, Search, ShieldCheck, Stethoscope } from "lucide-react";
import { Header } from "@/components/layout/Header.jsx";
import { Footer } from "@/components/layout/Footer.jsx";
import { MobileCtaBar } from "@/components/layout/MobileCtaBar.jsx";
import { DoctorCard, DoctorCardSkeleton } from "@/components/doctors/DoctorCard.jsx";
import { DoctorsPager } from "@/components/doctors/DoctorsPager.jsx";
import { WhatsAppGlyph } from "@/components/layout/WhatsAppGlyph.jsx";
import { listDoctors } from "@/lib/api.js";
import { whatsappLink } from "@/lib/config.js";
import { doctorsDirectory as copy } from "@/data/content.js";
import { cn } from "@/lib/cn.js";

/**
 * The full verified-doctor directory at /doctors.
 *
 * The homepage's TopDoctors rail answers "who would I be seeing?" with a
 * handful of cards and a "View all doctors" link — this is where that link
 * lands. It was pointing into the product app, which has no such page and
 * is `noindex` anyway; a public directory belongs on the public site.
 *
 * Filtering AND paging are client-side on a single fetch of every verified
 * doctor. The list is small (verified doctors on one platform, not a search
 * engine), and a round trip per keystroke would be slower and noisier than
 * working an array already in memory. If it ever grows past a few hundred,
 * this is the thing to revisit — the API already takes a specialty filter,
 * so the move is to push `page` down to it rather than to rewrite this.
 *
 * The page number lives in the query string so Back walks pages and a
 * filtered page-3 URL can be shared; the filters themselves stay in state,
 * because a half-typed search term does not deserve a history entry.
 *
 * Same three rules the rail lives by: it can be empty, slow or unreachable
 * and must still convert (WhatsApp is always one tap away), nothing here
 * throws on a null field, and no photo is invented for a doctor who has not
 * uploaded one.
 */
/** 12 divides evenly by the 2-, 3- and 4-column grids below, so a full page never leaves a ragged last row. */
const PAGE_SIZE = 12;

export default function DoctorsDirectory() {
  const [doctors, setDoctors] = useState([]);
  const [specialties, setSpecialties] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [reloadToken, setReloadToken] = useState(0);

  const [query, setQuery] = useState("");
  const [specialty, setSpecialty] = useState("all");

  const [searchParams, setSearchParams] = useSearchParams();
  const requestedPage = Math.max(1, Number(searchParams.get("page")) || 1);
  const resultsRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    setStatus("loading");

    // `request()` wraps every response as { ok, status, data } so callers
    // never branch on the failure type — the payload is under `.data`.
    listDoctors(undefined, { signal: controller.signal })
      .then((result) => {
        if (cancelled) return;
        if (!result.ok || !Array.isArray(result.data?.doctors)) {
          setStatus("error");
          return;
        }
        setDoctors(result.data.doctors);
        setSpecialties(Array.isArray(result.data.specialties) ? result.data.specialties : []);
        setStatus("ready");
      })
      .catch((error) => {
        if (cancelled || error?.name === "AbortError") return;
        setStatus("error");
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [reloadToken]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return doctors.filter((doctor) => {
      if (specialty !== "all" && doctor.specialty !== specialty) return false;
      if (!needle) return true;
      // Name, specialty, city and clinic — the four things someone actually
      // types when looking for a doctor.
      return [doctor.name, doctor.specialty, doctor.city, doctor.clinicName]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(needle));
    });
  }, [doctors, query, specialty]);

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  // Clamped, not trusted: ?page=99 (or a filter that just shrank the list
  // under the current page) must land on the last real page rather than on
  // an empty grid that looks like "no doctors".
  const page = Math.min(requestedPage, totalPages);
  const pageItems = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const goToPage = useCallback(
    (next) => {
      setSearchParams(
        (params) => {
          const updated = new URLSearchParams(params);
          if (next <= 1) updated.delete("page");
          else updated.set("page", String(next));
          return updated;
        },
        { replace: false },
      );
      // Back to the top of the results, not the top of the document: the
      // filters stay in view, and the reader keeps their place in the page.
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    [setSearchParams],
  );

  // A new filter is a new result set — page 4 of the old one means nothing.
  //
  // Compares the previous filter values rather than guarding on "first run":
  // StrictMode mounts effects twice in development, so a boolean ref flips on
  // the first pass and the second still strips the page out of a shared
  // /doctors?page=2 link. Values can't lie about whether a filter changed.
  const lastFilters = useRef({ query, specialty });
  useEffect(() => {
    const previous = lastFilters.current;
    if (previous.query === query && previous.specialty === specialty) return;
    lastFilters.current = { query, specialty };

    setSearchParams(
      (params) => {
        const updated = new URLSearchParams(params);
        updated.delete("page");
        return updated;
      },
      { replace: true },
    );
  }, [query, specialty, setSearchParams]);

  return (
    <>
      <Header />

      <main className="pt-16 lg:pt-[4.5rem]">
        {/* Header and controls in one band, not two.
            The first version gave the heading a full-height hero of its own:
            630px of chrome before the first card, its right half empty, and
            three doctors visible on a 1280 screen. This is a directory — the
            doctors are the content, and everything above them is a caption. */}
        <section className="border-b border-border/70 bg-surface-sunken/40">
          <div className="container-page py-7 lg:py-9">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-ink-soft transition-colors hover:text-brand"
            >
              <ArrowLeft aria-hidden className="size-4" />
              {copy.back}
            </Link>

            {/* Heading and the assurance sit on one line from `lg` up, so the
                right half carries something instead of nothing. */}
            <div className="mt-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
              <div className="min-w-0">
                <h1 className="font-display text-[clamp(1.6rem,1.25rem+1.4vw,2.25rem)] leading-[1.1] text-ink">
                  {copy.heading} <span className="text-brand">{copy.headingAccent}</span>
                </h1>
                <p className="mt-2 max-w-[58ch] text-[0.9375rem] leading-relaxed text-ink-soft">{copy.lede}</p>
              </div>

              <p className="inline-flex shrink-0 items-center gap-2 rounded-full bg-brand-soft px-3.5 py-1.5 text-[0.8125rem] font-semibold text-brand">
                <ShieldCheck aria-hidden className="size-4" />
                {copy.assurance}
              </p>
            </div>

            {/* Search and specialty on one row from `lg`: two full-width rows
                of controls above the results is a form, not a filter bar. */}
            <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center">
              <label className="relative block w-full lg:w-[22rem] lg:shrink-0">
                <span className="sr-only">{copy.searchLabel}</span>
                <Search
                  aria-hidden
                  className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-ink-faint"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={copy.searchPlaceholder}
                  className="h-11 w-full rounded-full border border-border bg-surface pl-11 pr-4 text-[0.9375rem] text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-brand"
                />
              </label>

              {specialties.length > 0 ? (
                <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 lg:mx-0 lg:flex-wrap lg:px-0">
                  {[{ value: "all", label: copy.allSpecialties }, ...specialties.map((s) => ({ value: s, label: s }))].map(
                    (option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setSpecialty(option.value)}
                        aria-pressed={specialty === option.value}
                        className={cn(
                          "shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-[0.8125rem] font-semibold transition-colors duration-200",
                          specialty === option.value
                            ? "border-brand bg-brand text-white"
                            : "border-border bg-surface text-ink-soft hover:border-brand/40 hover:text-brand",
                        )}
                      >
                        {option.label}
                      </button>
                    ),
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <section ref={resultsRef} className="container-page scroll-mt-24 py-7 lg:py-9">
          <p className="text-[0.8125rem] text-ink-muted" aria-live="polite">
            {status === "loading"
              ? copy.counting
              : copy.count(visible.length, doctors.length, {
                  from: (page - 1) * PAGE_SIZE + 1,
                  to: Math.min(page * PAGE_SIZE, visible.length),
                  paged: totalPages > 1,
                })}
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {status === "loading"
              ? Array.from({ length: 6 }, (_, index) => <DoctorCardSkeleton key={index} />)
              : pageItems.map((doctor, index) => <DoctorCard key={doctor.id} doctor={doctor} index={index} />)}
          </div>

          {status === "ready" && totalPages > 1 ? (
            <DoctorsPager page={page} totalPages={totalPages} onChange={goToPage} className="mt-9" />
          ) : null}

          {status === "ready" && visible.length === 0 ? (
            <EmptyState filtered={doctors.length > 0} onClear={() => { setQuery(""); setSpecialty("all"); }} />
          ) : null}

          {status === "error" ? <ErrorState onRetry={() => setReloadToken((n) => n + 1)} /> : null}
        </section>
      </main>

      <Footer />
      <MobileCtaBar />
    </>
  );
}

/**
 * Two different emptinesses, deliberately worded apart: a filter that matched
 * nothing is the visitor's to fix, while a platform with no verified doctors
 * yet is ours — and only the first gets a "clear filters" button.
 */
function EmptyState({ filtered, onClear }) {
  return (
    <div className="mt-4 rounded-3xl border border-border bg-surface px-6 py-12 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-brand-soft text-brand">
        <Stethoscope aria-hidden className="size-7" />
      </span>
      <p className="mt-4 text-[1.0625rem] font-semibold text-ink">
        {filtered ? copy.states.emptyFiltered : copy.states.empty}
      </p>
      <p className="mt-2 text-[0.9375rem] text-ink-soft">{copy.states.emptyHint}</p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {filtered ? (
          <button
            type="button"
            onClick={onClear}
            className="btn btn-secondary h-11 cursor-pointer rounded-full px-5 text-sm"
          >
            {copy.states.clear}
          </button>
        ) : null}
        <a
          href={whatsappLink(copy.states.askMessage)}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-whatsapp h-11 rounded-full px-5 text-sm"
        >
          <WhatsAppGlyph className="size-4" />
          {copy.states.ask}
        </a>
      </div>
    </div>
  );
}

/** The product being unreachable must never remove the way to book. */
function ErrorState({ onRetry }) {
  return (
    <div className="mt-4 rounded-3xl border border-border bg-surface px-6 py-12 text-center">
      <p className="text-[1.0625rem] font-semibold text-ink">{copy.states.error}</p>
      <p className="mt-2 text-[0.9375rem] text-ink-soft">{copy.states.errorFallback}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onRetry}
          className="btn btn-secondary h-11 cursor-pointer rounded-full px-5 text-sm"
        >
          <RefreshCw aria-hidden className="size-4" />
          {copy.states.errorAction}
        </button>
        <a
          href={whatsappLink()}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-whatsapp h-11 rounded-full px-5 text-sm"
        >
          <WhatsAppGlyph className="size-4" />
          {copy.states.ask}
        </a>
      </div>
    </div>
  );
}
