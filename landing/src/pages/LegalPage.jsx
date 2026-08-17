import { useEffect } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { Header } from "@/components/layout/Header.jsx";
import { Footer } from "@/components/layout/Footer.jsx";
import { legalMeta } from "@/data/legal.js";

/**
 * Shared shell for the Privacy Policy and Terms of Service.
 *
 * One measure, one type scale, no artwork: legal text is read, not scanned,
 * and every decoration here would be a thing between the reader and the
 * sentence that binds them.
 *
 * Both documents are `noindex`-free on purpose — a policy nobody can find is
 * not published — and each carries its own last-updated date, because a
 * promise with no date is one nobody can hold you to.
 */
export function LegalPage({ doc }) {
  useEffect(() => {
    document.title = `${doc.title} — MrDocly`;
  }, [doc.title]);

  return (
    <>
      <Header />

      <main className="pt-16 lg:pt-[4.5rem]">
        <div className="container-page py-10 lg:py-14">
          <div className="mx-auto max-w-[68ch]">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-ink-soft transition-colors hover:text-brand"
            >
              <ArrowLeft aria-hidden className="size-4" />
              Back to home
            </Link>

            <h1 className="font-display mt-5 text-[clamp(1.75rem,1.4rem+1.5vw,2.5rem)] leading-[1.1] text-ink">
              {doc.title}
            </h1>
            <p className="mt-2 text-[0.8125rem] text-ink-muted">Last updated {legalMeta.lastUpdated}</p>
            <p className="mt-5 text-[1.0625rem] leading-[1.75] text-ink-soft">{doc.intro}</p>

            <div className="mt-10 space-y-9">
              {doc.sections.map((section) => (
                <section key={section.heading}>
                  <h2 className="text-[1.125rem] font-bold leading-snug text-ink">{section.heading}</h2>

                  {section.body?.map((paragraph) => (
                    <p key={paragraph} className="mt-3 text-[0.9375rem] leading-[1.75] text-ink-soft">
                      {paragraph}
                    </p>
                  ))}

                  {section.list ? (
                    <ul className="mt-3 space-y-2">
                      {section.list.map((item) => (
                        <li
                          key={item}
                          className="relative pl-5 text-[0.9375rem] leading-[1.75] text-ink-soft before:absolute before:left-0 before:top-[0.7em] before:size-1.5 before:rounded-full before:bg-brand/60"
                        >
                          {item}
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {/* The emergency line is the one sentence on these pages
                      that can matter within the hour, so it does not read as
                      another clause in a list. */}
                  {section.callout ? (
                    <p className="mt-4 flex gap-3 rounded-2xl border border-danger/20 bg-danger-soft/60 px-4 py-3.5 text-[0.9375rem] font-semibold leading-relaxed text-danger">
                      <AlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0" />
                      {section.callout}
                    </p>
                  ) : null}
                </section>
              ))}
            </div>

            <p className="mt-12 border-t border-border pt-6 text-[0.8125rem] leading-relaxed text-ink-muted">
              Questions about this document? Write to {legalMeta.email}.
            </p>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
