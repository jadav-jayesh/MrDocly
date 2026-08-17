import { ArrowRight, CircleCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { audiencePanels } from "@/data/content.js";
import { whatsappLink } from "@/lib/config.js";
import { WhatsAppGlyph } from "@/components/layout/WhatsAppGlyph.jsx";
import { DoctorDashboardMock } from "@/components/visuals/DoctorDashboardMock.jsx";
import { Reveal } from "@/components/ui/Reveal.jsx";
import { cn } from "@/lib/cn.js";

/**
 * AudiencePanels — "what's in it for me", answered twice, side by side.
 *
 * The two panels carry the page's `#for-patients` and `#for-doctors`
 * anchors, and the section itself carries `#features`; all three nav items
 * land on real content rather than on an anchor that no longer exists.
 */
export function AudiencePanels() {
  const { patients, doctors } = audiencePanels;

  return (
    <section id="features" className="section pt-0 lg:pt-0">
      <div className="container-page">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
          <Reveal id="for-patients" className="card scroll-mt-28 p-6 sm:p-8">
            <div className="grid gap-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-start sm:gap-7">
              <PhoneThumb thread={patients.thread} />

              <div className="min-w-0">
                <PanelLabel>{patients.label}</PanelLabel>
                <h3 className="font-display mt-3 text-[1.375rem] text-ink">{patients.heading}</h3>
                <Checklist items={patients.items} />
                <a
                  href={whatsappLink(patients.cta.label)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-whatsapp mt-7 rounded-xl"
                >
                  {patients.cta.label}
                  <ArrowRight aria-hidden className="size-4" strokeWidth={2.4} />
                </a>
              </div>
            </div>
          </Reveal>

          <Reveal delay={100} id="for-doctors" className="card scroll-mt-28 p-6 sm:p-8">
            <div className="grid gap-7 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-start">
              <div className="min-w-0">
                <PanelLabel>{doctors.label}</PanelLabel>
                <h3 className="font-display mt-3 text-[1.375rem] text-ink">{doctors.heading}</h3>
                <Checklist items={doctors.items} />
                <Link to={doctors.cta.to} className="btn btn-primary mt-7 rounded-xl">
                  {doctors.cta.label}
                  <ArrowRight aria-hidden className="size-4" strokeWidth={2.4} />
                </Link>
              </div>

              <DoctorDashboardMock />
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function PanelLabel({ children }) {
  return (
    <p className="inline-flex rounded-md bg-brand-soft px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-brand">
      {children}
    </p>
  );
}

function Checklist({ items }) {
  return (
    <ul className="mt-5 space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5 text-[14px] leading-relaxed text-ink-soft">
          <CircleCheck
            aria-hidden
            className="mt-[3px] size-[18px] shrink-0 fill-brand text-white"
            strokeWidth={2.2}
          />
          {item}
        </li>
      ))}
    </ul>
  );
}

/** A small static phone with a WhatsApp badge clipped to its corner — a
 * quiet thumbnail beside the checklist, not a second performance of the
 * hero's live demo. */
function PhoneThumb({ thread }) {
  return (
    <div aria-hidden className="relative mx-auto w-[9.5rem] shrink-0 sm:mx-0">
      <span className="glow glow-accent -left-6 top-8 size-32 opacity-50" />
      <div className="relative rounded-[1.375rem] border border-ink/20 bg-white p-1 shadow-[var(--edge-light),var(--shadow-raised)]">
        <div className="whatsapp-canvas flex aspect-[9/16] flex-col justify-end gap-1 overflow-hidden rounded-[1.125rem] p-1.5">
          <span className="-mx-1.5 -mt-1.5 mb-auto flex h-5 items-center justify-center rounded-t-[1.125rem] bg-whatsapp-ink text-[8.5px] font-semibold text-white/90">
            MrDocly
          </span>
          {thread.map((message) => (
            <span
              key={message.text}
              className={cn(
                "max-w-[88%] rounded-md px-1.5 py-1 text-[9px] leading-snug text-whatsapp-text shadow-[0_1px_1px_rgb(0_0_0/0.12)]",
                message.from === "user"
                  ? "ml-auto rounded-tr-sm bg-whatsapp-out"
                  : "rounded-tl-sm bg-white",
              )}
            >
              {message.text}
            </span>
          ))}
        </div>
      </div>

      <span className="absolute -left-5 top-8 grid size-11 place-items-center rounded-xl bg-brand text-white shadow-[var(--edge-light-strong),var(--shadow-brand)]">
        <WhatsAppGlyph className="size-6" />
      </span>
    </div>
  );
}
