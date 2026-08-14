import { useEffect, useMemo, useRef, useState } from "react";
import {
  Battery,
  Camera,
  Check,
  CheckCheck,
  ChevronLeft,
  EllipsisVertical,
  List,
  Mic,
  Paperclip,
  Search,
  SignalHigh,
  Smile,
  Wifi,
} from "lucide-react";
import { steps } from "@/data/chat-script.js";
import { useAutoStep } from "@/hooks/use-auto-step.js";
import { cn } from "@/lib/cn.js";

// The flow is eight steps now, and several of them carry a list of buttons
// or a summary rather than one line — 2.2s was enough to read a sentence but
// not a five-row confirmation.
const STEP_MS = 2600;

/** How many of a step's messages are the patient's own — those render the
 * instant a step becomes current. The rest are the bot's, and wait behind
 * the typing indicator, matching how the real app doesn't answer instantly. */
function leadingUserCount(step) {
  let count = 0;
  while (count < step.messages.length && step.messages[count].from === "user") count++;
  return count;
}

/**
 * The hero's proof: the product's WhatsApp booking flow, played back in a
 * phone frame.
 *
 * The thread is cumulative — each step appends to what came before, so the
 * conversation grows the way a real one does rather than swapping wholesale.
 * It restarts from the top once it reaches the confirmation, holds while the
 * visitor presses on it, and does not run at all under reduced motion (which
 * parks it on the completed thread instead — the whole story, not a
 * fragment).
 */
export function WhatsAppDemo() {
  const { ref, index, paused, reduced, onScreen, handlers } = useAutoStep(steps.length, STEP_MS);
  const scrollerRef = useRef(null);
  const step = steps[index];

  // A brief "typing…" beat before the bot's half of the current step
  // appears. The patient's own message (if this step has one) still shows
  // immediately — nothing makes a visitor wait to see what THEY just sent.
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (reduced || leadingUserCount(step) === step.messages.length) {
      setTyping(false);
      return;
    }
    setTyping(true);
    const timer = setTimeout(() => setTyping(false), 520);
    return () => clearTimeout(timer);
  }, [index, reduced, step]);

  const visibleMessages = useMemo(
    () =>
      steps.slice(0, index + 1).flatMap((s, stepIndex) => {
        const isCurrent = stepIndex === index;
        const cutoff = isCurrent && typing ? leadingUserCount(s) : s.messages.length;
        return s.messages.slice(0, cutoff).map((message, messageIndex) => ({
          ...message,
          // Stable per position so React reuses bubbles across steps and only
          // the newly appended ones animate in.
          key: `${s.id}-${messageIndex}`,
          isNew: stepIndex === index,
        }));
      }),
    [index, typing],
  );

  // Follow the conversation down as it grows, the way the real app does.
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollTo({ top: scroller.scrollHeight, behavior: reduced ? "auto" : "smooth" });
  }, [index, typing, reduced, onScreen, paused]);

  return (
    <div
      ref={ref}
      {...handlers}
      tabIndex={0}
      aria-label="MrDocly WhatsApp booking demo, playing automatically"
      className="wa-type relative mx-auto w-full max-w-[17.5rem] shrink-0 sm:max-w-[16rem] lg:max-w-[16.5rem] xl:max-w-[19rem]"
    >
      {/* Ambient light behind the device, so the phone sits in a lit space
          rather than floating on flat paper. */}
      <div aria-hidden className="pointer-events-none absolute -inset-x-10 -inset-y-8 -z-10 overflow-hidden">
        <span className="glow glow-brand left-[-12%] top-[6%] size-56" />
        <span className="glow glow-accent bottom-[4%] right-[-14%] size-48" />
      </div>

      {/* The bezel: a crisp outer edge, a light-catching gradient body with an
          inset white ring, and a darker hairline around the screen itself. One
          hairline alone does not read as a moulded frame. */}
      <div className="relative rounded-[2.25rem] border border-ink/25 bg-gradient-to-b from-[#2b3140] via-[#171b24] to-[#2b3140] p-[3px] shadow-[var(--edge-light),var(--shadow-lifted)] sm:rounded-[2.5rem]">
        {/* Hardware silhouette. Without these the frame reads as a rounded
            card; with them it reads as a device, which is the entire point of
            drawing a phone instead of a plain screenshot. */}
        <span aria-hidden className="absolute -right-[2px] top-[24%] h-14 w-[3px] rounded-l-sm bg-ink/40" />
        <span aria-hidden className="absolute -left-[2px] top-[15%] h-8 w-[3px] rounded-r-sm bg-ink/40" />
        <span aria-hidden className="absolute -left-[2px] top-[25%] h-8 w-[3px] rounded-r-sm bg-ink/40" />

        <div className="relative flex aspect-[9/18.5] flex-col overflow-hidden rounded-[2.125rem] bg-whatsapp-ink sm:rounded-[2.375rem]">
          {/* Notch. */}
          <span
            aria-hidden
            className="absolute left-1/2 top-0 z-10 h-4 w-[38%] -translate-x-1/2 rounded-b-2xl bg-[#171b24]"
          />

          <div className="relative flex shrink-0 items-center justify-between bg-whatsapp-ink px-3.5 pb-1 pt-1.5 text-[10px] font-medium leading-[14px] text-white/85">
            <span>9:41</span>
            <span className="flex items-center gap-1">
              <SignalHigh aria-hidden className="size-2.5" />
              <Wifi aria-hidden className="size-2.5" />
              <Battery aria-hidden className="size-3" />
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 bg-whatsapp-ink px-2.5 pb-2.5 text-white shadow-[0_1px_0_rgb(0_0_0/0.12)]">
            <ChevronLeft aria-hidden className="size-4 shrink-0 text-white/80" strokeWidth={2.2} />
            {/* No contact avatar: the brand is text-only, and an empty or
                initial-filled disc would read as a mark by another name. The
                title block carries the name on its own, so the row starts at
                the back chevron and runs straight into it. */}
            <span className="min-w-0 flex-1 pl-1">
              {/* The real client's title bar is the platform's medium
                  weight, not a bold — semibold read as a shout next to
                  Roboto's own. */}
              <span className="block truncate text-[14px] font-medium leading-[18px]">MrDocly</span>
              <span className="block text-[11px] leading-[14px] text-white/70">Online</span>
            </span>
            <Search aria-hidden className="size-3.5 shrink-0 text-white/80" strokeWidth={2} />
            <EllipsisVertical aria-hidden className="size-3.5 shrink-0 text-white/80" strokeWidth={2} />
          </div>

          <div
            ref={scrollerRef}
            className="whatsapp-canvas no-scrollbar min-h-0 flex-1 overflow-y-auto px-2.5 py-3"
          >
            {/* Bottom-anchored, like the real client: at the top of the loop
                two bubbles sit above the composer instead of stranding an
                empty canvas below them. */}
            <div className="flex min-h-full flex-col justify-end space-y-1.5">
              <p className="wa-meta mx-auto w-fit rounded-md bg-black/10 px-2 py-0.5 font-medium text-whatsapp-meta">
                Today
              </p>
              {visibleMessages.map((message) => (
                <Bubble key={message.key} message={message} animate={message.isNew && !reduced} />
              ))}
              {typing ? <TypingBubble /> : null}
            </div>
          </div>

          {/* Composer — inert, it exists so the frame reads as WhatsApp. The
              real client puts a white raised input on a tinted bar; icons
              rather than placeholder text, because this is chrome and the page
              invents no copy. */}
          <div
            aria-hidden
            className="flex shrink-0 items-center gap-1.5 border-t border-border bg-surface-sunken px-2 py-2"
          >
            <span className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1.5 shadow-[var(--edge-light),var(--shadow-xs)]">
              <Smile className="size-3.5 shrink-0 text-whatsapp-meta" strokeWidth={1.8} />
              <span className="h-3 w-px bg-whatsapp-meta/50" />
              <span className="min-w-0 flex-1" />
              <Paperclip className="size-3.5 shrink-0 text-whatsapp-meta" strokeWidth={1.8} />
              <Camera className="size-3.5 shrink-0 text-whatsapp-meta" strokeWidth={1.8} />
            </span>
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand shadow-[var(--edge-light-strong),0_2px_6px_-1px_rgb(18_159_71/0.5)]">
              <Mic className="size-3.5 text-white" strokeWidth={2} />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The three-dot "typing…" bubble that stands in for the bot's reply while
 * `typing` is true. Never rendered under reduced motion — see the effect in
 * `WhatsAppDemo` that skips setting `typing` true in the first place. */
function TypingBubble() {
  return (
    <div className="flex animate-pop justify-start">
      <div className="flex items-center gap-1 rounded-xl rounded-tl-sm bg-whatsapp-in px-2.5 py-2 shadow-[0_1px_1px_rgb(0_0_0/0.14)]">
        {[0, 1, 2].map((dot) => (
          <span
            key={dot}
            aria-hidden
            className="size-1.5 animate-blink rounded-full bg-whatsapp-meta"
            style={{ animationDelay: `${dot * 0.15}s` }}
          />
        ))}
      </div>
    </div>
  );
}

function Bubble({ message, animate }) {
  const outgoing = message.from === "user";

  return (
    <div className={cn("flex", outgoing ? "justify-end" : "justify-start", animate && "animate-pop")}>
      <div
        className={cn(
          // The real client's bubble shadow is a single tight 1px drop, not a
          // soft glow — Tailwind's shadow-sm reads too diffuse next to it.
          "wa-body max-w-[86%] rounded-lg px-[9px] py-[6px] text-whatsapp-text shadow-[0_1px_1px_rgb(0_0_0/0.14)]",
          outgoing ? "rounded-tr-sm bg-whatsapp-out" : "rounded-tl-sm bg-whatsapp-in",
        )}
      >
        {message.text ? (
          <p className="whitespace-pre-line">
            {message.done ? (
              <span
                aria-hidden
                className="mr-1 inline-grid size-[13px] translate-y-[2px] place-items-center rounded-[3px] bg-brand align-baseline"
              >
                <Check className="size-[9px] text-white" strokeWidth={4} />
              </span>
            ) : null}
            {message.text}
          </p>
        ) : null}

        {message.card ? <DoctorCard card={message.card} /> : null}

        {message.summary ? (
          <dl className="mt-1.5 space-y-0.5">
            {message.summary.map((row) => (
              <div key={row.label} className="flex gap-1.5">
                <dt className="shrink-0 text-[12px] leading-[16px] text-whatsapp-meta">
                  {row.label}:
                </dt>
                <dd className="min-w-0 flex-1 text-[12px] font-semibold leading-[16px]">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}

        {message.fields ? (
          <ul className="mt-1.5 space-y-0.5">
            {message.fields.map((field) => (
              <li key={field} className="flex items-start gap-1.5 text-[12px] leading-[16px]">
                <span aria-hidden className="mt-[6px] size-1 shrink-0 rounded-full bg-whatsapp-meta" />
                {field}
              </li>
            ))}
          </ul>
        ) : null}

        {message.link ? (
          <p className="mt-1 truncate text-[12px] font-medium leading-[16px] text-whatsapp-action underline">
            {message.link}
          </p>
        ) : null}

        {message.note ? (
          <p className="mt-1 text-[11px] leading-[15px] text-whatsapp-meta">{message.note}</p>
        ) : null}

        <p className="wa-meta mt-0.5 flex items-center justify-end gap-1 text-whatsapp-meta">
          {message.meta}
          {outgoing ? (
            <CheckCheck aria-hidden className="size-3 shrink-0 text-[#3fbf5f]" />
          ) : (
            <Check aria-hidden className="size-3 shrink-0 opacity-0" />
          )}
        </p>

        {/* Reply buttons and list rows: full-bleed, hairline-divided and blue,
            the way the real client draws an interactive message. Inert — the
            demo plays itself, and a fake tappable control would be a lie. */}
        {message.options || message.action ? (
          <div aria-hidden className="-mx-[9px] -mb-[6px] mt-1 border-t border-black/10">
            {(message.options ?? [message.action]).map((option) => (
              <p
                key={option}
                className="flex items-center justify-center gap-1.5 border-b border-black/10 px-2 py-[7px] text-[12px] font-medium leading-[16px] text-whatsapp-action last:border-b-0"
              >
                {message.options ? (
                  <List className="size-3 shrink-0" strokeWidth={2.4} />
                ) : (
                  <Check className="size-3 shrink-0" strokeWidth={3} />
                )}
                {option}
              </p>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** The doctor result the bot sends back — the same four lines the live bot
 * puts on a doctor card: name, specialty, fee and years of experience. */
function DoctorCard({ card }) {
  return (
    <div className="mt-1.5 rounded-md border border-black/10 bg-black/[0.03] px-2 py-1.5">
      <p className="text-[13px] font-semibold leading-[17px]">{card.name}</p>
      <p className="text-[11px] leading-[15px] text-whatsapp-meta">{card.specialty}</p>
      <p className="mt-0.5 text-[12px] leading-[16px]">{card.fee}</p>
      <p className="text-[11px] leading-[15px] text-whatsapp-meta">{card.experience}</p>
    </div>
  );
}
