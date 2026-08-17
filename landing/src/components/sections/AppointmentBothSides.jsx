import { ArrowLeftRight, CalendarCheck, CircleCheck, Ticket, UserRound } from "lucide-react";
import { appointmentBothSides as data } from "@/data/content.js";
import { WhatsAppGlyph } from "@/components/layout/WhatsAppGlyph.jsx";
import { Reveal } from "@/components/ui/Reveal.jsx";
import { cn } from "@/lib/cn.js";

/**
 * AppointmentBothSides.
 *
 * The same booking shown as it lands in two real places: the patient's
 * WhatsApp receipt and the doctor's portal row. One appointment, two
 * screens — not two illustrations invented separately, which is why the
 * doctor, the slot and the fee are identical on both sides.
 */
export function AppointmentBothSides() {
  return (
    <section id="both-sides" className="section pt-0 lg:pt-0">
      <div className="container-page">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-brand">{data.kicker}</p>
          <h2 className="font-display mt-3 text-[1.625rem] text-ink sm:text-[2rem]">{data.heading}</h2>
          <p className="mt-3 text-[14px] text-ink-soft">{data.lede}</p>
        </Reveal>

        <div className="section-body flex flex-col items-stretch justify-center gap-4 lg:flex-row lg:items-center">
          {/* Patient side — a WhatsApp receipt beside the chat it arrived in. */}
          <Reveal className="card w-full max-w-xl overflow-hidden p-4 sm:p-5">
            <p className="flex items-center gap-2 text-[13px] font-bold text-ink">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-on-brand">
                <WhatsAppGlyph className="size-3.5" />
              </span>
              {data.patientView.label}
            </p>

            <div className="mt-4 flex items-stretch gap-4">
              <div className="min-w-0 flex-1 rounded-xl border border-border bg-surface p-4 shadow-[var(--edge-light),var(--shadow-xs)]">
                <p className="text-[14px] font-bold text-ink">{data.patientView.doctor}</p>
                <p className="mt-0.5 text-[11.5px] text-ink-muted">{data.patientView.specialty}</p>

                <ul className="mt-4 space-y-2.5">
                  <ReceiptRow icon={CalendarCheck} value={data.patientView.day} />
                  <ReceiptRow icon={Ticket} value={data.patientView.field} />
                  <ReceiptRow icon={CircleCheck} value={data.patientView.detail} />
                </ul>

                <span className="mt-4 inline-flex rounded-md bg-brand-light/70 px-2.5 py-1 text-[11px] font-bold text-brand">
                  {data.patientView.status}
                </span>
              </div>

              <ChatThumb thread={data.patientView.thread} />
            </div>
          </Reveal>

          {/* Swap glyph — one row in one database, read from two ends. */}
          <span
            aria-hidden
            className="mx-auto grid size-11 shrink-0 place-items-center rounded-full bg-brand-soft text-brand shadow-[var(--edge-light)] lg:-mx-2 lg:z-10"
          >
            <ArrowLeftRight className="size-5 rotate-90 lg:rotate-0" strokeWidth={2.2} />
          </span>

          {/* Doctor side — the portal booking row. */}
          <Reveal delay={100} className="card w-full max-w-xl overflow-hidden p-4 sm:p-5">
            <p className="flex items-center gap-2 text-[13px] font-bold text-ink">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-on-brand">
                <UserRound aria-hidden className="size-3.5" strokeWidth={2.4} />
              </span>
              {data.doctorView.label}
            </p>

            <div className="mt-4 rounded-xl border border-border bg-surface p-4 shadow-[var(--edge-light),var(--shadow-xs)]">
              <p className="text-[14px] font-bold text-ink">{data.doctorView.heading}</p>

              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
                {data.doctorView.fields.map((field) => (
                  <Field key={field.label} label={field.label} value={field.value} />
                ))}
              </dl>

              <dl className="mt-4 grid grid-cols-2 gap-x-4 sm:grid-cols-4">
                <Field label={data.doctorView.amount.label} value={data.doctorView.amount.value} />
                <div>
                  <dt className="text-[10.5px] text-ink-muted">{data.doctorView.status.label}</dt>
                  <dd className="mt-1">
                    <span className="inline-flex items-center gap-1 rounded-md bg-brand-light/70 px-2 py-0.5 text-[11px] font-bold text-brand">
                      <CircleCheck aria-hidden className="size-3" strokeWidth={2.6} />
                      {data.doctorView.status.value}
                    </span>
                  </dd>
                </div>
              </dl>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function ReceiptRow({ icon: IconComponent, value }) {
  return (
    <li className="flex items-center gap-2.5 text-[12.5px] text-ink-soft">
      <IconComponent aria-hidden className="size-[18px] shrink-0 text-brand" strokeWidth={2} />
      {value}
    </li>
  );
}

function Field({ label, value }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10.5px] text-ink-muted">{label}</dt>
      <dd className="mt-1 truncate text-[12.5px] font-bold text-ink">{value}</dd>
    </div>
  );
}

/** The tail of the chat the receipt came out of. Decorative — every fact in
 * it is already stated as real text in the receipt beside it — but the
 * bubbles carry their actual words, because empty grey blocks read as a
 * loading state rather than as a conversation. */
function ChatThumb({ thread }) {
  return (
    <div aria-hidden className="hidden w-[10.5rem] shrink-0 sm:block">
      <div className="h-full rounded-[1.125rem] border border-ink/20 bg-white p-1 shadow-[var(--edge-light),var(--shadow-soft)]">
        <div className="whatsapp-canvas flex h-full flex-col gap-1 overflow-hidden rounded-[0.875rem] p-1.5">
          <span className="-mx-1.5 -mt-1.5 mb-0.5 flex h-4 items-center justify-center rounded-t-[0.875rem] bg-whatsapp-ink text-[8px] font-semibold text-white/90">
            MrDocly
          </span>
          {thread.map((message) => (
            <span
              key={message.text}
              className={cn(
                "max-w-[88%] rounded px-1.5 py-1 text-[9px] leading-snug text-whatsapp-text shadow-[0_1px_1px_rgb(0_0_0/0.12)]",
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
    </div>
  );
}
