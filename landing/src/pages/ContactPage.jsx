import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Mail, MessageCircle, Clock, LifeBuoy } from "lucide-react";
import { Header } from "@/components/layout/Header.jsx";
import { Footer } from "@/components/layout/Footer.jsx";
import { platformStats } from "@/lib/api.js";
import { contactPage as copy } from "@/data/content.js";

/**
 * Support and contact, at /contact.
 *
 * The footer and the Resources menu on /doctor had pointed "Support",
 * "Contact us", "Help centre" and "Book a demo" at `#support` and `#contact`
 * — anchors that existed on no page, so all four did nothing at all.
 *
 * One destination rather than four: they were the same question asked in
 * different words, and a help centre with no articles behind it is a fifth
 * dead end waiting to happen.
 *
 * Channels are read from PlatformSettings rather than hard-coded, so changing
 * the support address is a settings edit and not a deploy. A channel that is
 * not configured is not rendered — see the `whatsapp` null in the API, which
 * withholds the number while it is still the shipped placeholder.
 */
export default function ContactPage() {
  const [support, setSupport] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();

  /**
   * This page is reached from the footer and the menu, which exist on every
   * page — so "back" means whichever one they left, not always the homepage.
   *
   * React Router stamps `key: "default"` on the entry a visitor arrived on
   * directly. Calling navigate(-1) there would walk them out of the site
   * entirely, into whatever they were looking at before, so that case falls
   * back to a real link home.
   */
  const canGoBack = location.key !== "default";

  useEffect(() => {
    document.title = `${copy.title} — MrDocly`;
  }, []);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    platformStats({ signal: controller.signal })
      .then((result) => {
        if (!cancelled && result.ok && result.data?.support) setSupport(result.data.support);
      })
      .catch((error) => {
        if (error.name !== "AbortError") console.error("Support details unavailable:", error);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  return (
    <>
      <Header />

      <main className="pt-16 lg:pt-[4.5rem]">
        <div className="container-page py-10 lg:py-14">
          {canGoBack ? (
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-ink-soft transition-colors hover:text-brand"
            >
              <ArrowLeft aria-hidden className="size-4" />
              {copy.back}
            </button>
          ) : (
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-ink-soft transition-colors hover:text-brand"
            >
              <ArrowLeft aria-hidden className="size-4" />
              {copy.back}
            </Link>
          )}

          <div className="mx-auto mt-8 max-w-[64rem]">
            <header className="max-w-[42rem]">
              <h1 className="font-display text-[clamp(1.75rem,1.4rem+1.5vw,2.5rem)] leading-[1.1] text-ink">
                {copy.title}
              </h1>
              <p className="mt-4 text-[1.0625rem] leading-[1.7] text-ink-soft">{copy.lede}</p>
            </header>

            {/* The channels carry the weight and get the wider column; the
                two reassurance panels are context, not action, so they sit
                beside them as an aside instead of below as two more
                full-width cards that looked exactly like the first. */}
            <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
              <div className="grid content-start gap-4">
                {support?.whatsapp ? (
                  <Channel
                    icon={MessageCircle}
                    title={copy.channels.whatsapp.title}
                    body={copy.channels.whatsapp.body}
                    actionLabel={copy.channels.whatsapp.action}
                    href={`https://wa.me/${support.whatsapp}?text=${encodeURIComponent(copy.channels.whatsapp.message)}`}
                    external
                  />
                ) : null}

                {support?.email ? (
                  <Channel
                    icon={Mail}
                    title={copy.channels.email.title}
                    body={copy.channels.email.body}
                    actionLabel={support.email}
                    href={`mailto:${support.email}?subject=${encodeURIComponent(copy.channels.email.subject)}`}
                  />
                ) : null}

                {/* Shown while the channels load and if they never arrive.
                    The page must not look broken because one fetch failed —
                    and must not invent an address to fill the gap. */}
                {!support ? (
                  <p className="rounded-2xl border border-border bg-surface-sunken px-5 py-4 text-[14px] text-ink-muted">
                    {copy.loading}
                  </p>
                ) : null}
              </div>

              {/* `self-start` so the panel hugs its own content: a grid item
                  stretches to the row by default, which left the tinted block
                  running on well past its last line. */}
              <aside className="grid content-start gap-5 self-start rounded-2xl bg-surface-sunken p-6">
                <Aside icon={Clock} title={copy.hours.title}>
                  <p className="text-[13.5px] leading-relaxed text-ink-muted">{copy.hours.body}</p>
                </Aside>

                <span className="h-px bg-border" aria-hidden />

                <Aside icon={LifeBuoy} title={copy.patients.title}>
                  <p className="text-[13.5px] leading-relaxed text-ink-muted">{copy.patients.body}</p>
                  <Link
                    to="/doctors"
                    className="mt-2.5 inline-flex items-center gap-1 text-[13.5px] font-semibold text-brand hover:underline"
                  >
                    {copy.patients.action}
                    <ArrowRight aria-hidden className="size-3.5" />
                  </Link>
                </Aside>
              </aside>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}

function Channel({ icon: Icon, title, body, actionLabel, href, external = false }) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : null)}
      className="card card-interactive group flex items-start gap-4 p-5 sm:p-6"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
        <Icon className="size-5" strokeWidth={2} aria-hidden />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block text-[15.5px] font-semibold text-ink">{title}</span>
        <span className="mt-1.5 block text-[13.5px] leading-relaxed text-ink-muted">{body}</span>
        <span className="mt-3.5 inline-flex items-center gap-1.5 break-all text-[13.5px] font-semibold text-brand">
          {actionLabel}
          <ArrowRight
            aria-hidden
            className="size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5"
          />
        </span>
      </span>
    </a>
  );
}

/** A quiet panel in the aside: context for the channels, not a fourth card. */
function Aside({ icon: Icon, title, children }) {
  return (
    <div>
      <h2 className="flex items-center gap-2 text-[14px] font-semibold text-ink">
        <Icon aria-hidden className="size-4 shrink-0 text-ink-faint" strokeWidth={1.8} />
        {title}
      </h2>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}
