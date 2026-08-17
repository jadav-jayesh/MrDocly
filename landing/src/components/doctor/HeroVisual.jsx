import {
  AlertCircle,
  Bell,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  Clock,
  History,
  IndianRupee,
  LayoutGrid,
  ListChecks,
  Mic,
  Paperclip,
  Play,
  Smile,
  Sticker,
  UserRound,
  Users,
} from "lucide-react";
import {
  doctorHeroActivity,
  doctorHeroChat,
  doctorHeroEarnings,
  doctorHeroKpis,
  doctorHeroPortal,
  doctorHeroUpcoming,
} from "@/data/doctor-content.js";
import { WhatsAppGlyph } from "@/components/layout/WhatsAppGlyph.jsx";
import { DoctorWordmark } from "./DoctorBrand.jsx";

/**
 * The hero's right-hand composition: the MrDocly doctor portal as the doctor
 * actually sees it — section nav, the Today's Patients table, the WhatsApp
 * assistant thread, the counter row, and the two summary panels.
 *
 * Built as live DOM, not as the pack's flattened `product/*.svg` plates. Baked
 * text is unselectable, blurs on a retina display, freezes at one size and is
 * invisible to a translation layer; live text is none of those things, and the
 * numbers here can later be swapped for real ones without redrawing artwork.
 *
 * Scale
 *   The whole composition is typeset in `em` off one root `font-size` (see
 *   `.doc-hero-scale` in doctor.css), so it scales as a single object rather
 *   than reflowing into a dashboard with a broken internal rhythm. That base
 *   is held at 13–15px — a legibility floor — instead of being derived from
 *   the composition's width, because the hero never gives the composition the
 *   width the design reference was drawn at (see the note in doctor.css).
 *   Nothing here is set below 0.78em.
 *
 * Structure
 *   Because the type no longer shrinks to fit, the density does. Every step
 *   below — whether the portal nav is drawn, which table columns are drawn,
 *   how many counters share a row, how the three lower panels lay out — is a
 *   container query against the composition's own width (`@min-[…]`), not a
 *   viewport media query. The composition sits at 767–819px in a split hero
 *   and at the full measure below 1400px, so the two disagree by enough that
 *   viewport-keyed steps fired where the content did not actually fit. The
 *   container declaration sits on the wrapper and every reader one level in:
 *   an element cannot query a container it declares itself.
 *
 * Accessibility
 *   The figures, names and timestamps are sample data transcribed from the
 *   design reference. Read out cell by cell they are 60-odd disjointed
 *   fragments of fiction, so the mock is hidden from assistive technology and
 *   summarised once, in a sentence, by the `sr-only` paragraph below.
 */
export function HeroVisual() {
  return (
    <div className="[container-type:inline-size]">
      <p className="sr-only">
        A preview of the MrDocly doctor portal: today’s patient list with each visit’s token,
        complaint, time and status; the WhatsApp assistant confirming a booking; counters for
        total, confirmed, in-consultation and pending patients alongside the day’s earnings; and
        panels for upcoming appointments and recent activity.
      </p>

      {/* Three bands rather than the reference's two columns. Nesting the
          counters and the summary panels beside the chat card left the
          counter row ~570px for five tiles and each panel ~250px, which is
          what forced the type down in the first place; across the full
          measure the same content gets 800px and reads at 14px. */}
      <div aria-hidden className="doc-hero-scale relative flex flex-col gap-[1.05em]">
        <PortalRow />
        <KpiRow />

        {/* Chat, then the two summary panels. Three across once the
            composition can give the narrowest of them ~200px of text;
            before that the chat takes its own full-width row so the pair
            below stays even rather than leaving a hole. */}
        <div className="grid gap-[1.05em] @min-[520px]:grid-cols-2 @min-[760px]:grid-cols-[1.15fr_1fr_1.1fr] @min-[760px]:gap-[0.85em]">
          <ChatCard className="@min-[520px]:col-span-2 @min-[760px]:col-span-1" />
          <UpcomingPanel />
          <ActivityPanel />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ portal row */

const NAV_ICONS = {
  grid: LayoutGrid,
  users: Users,
  list: ListChecks,
  history: History,
  profile: UserRound,
};

function PortalRow() {
  return (
    <div className="grid gap-[1.05em] @min-[760px]:grid-cols-[14.25em_minmax(0,1fr)] @min-[760px]:gap-[0.85em]">
      <PortalNav />
      <PatientsPanel />
    </div>
  );
}

/**
 * Drawn only once the composition is wide enough to spend ~180px on it and
 * still leave the table its six columns — below that the table is the more
 * useful half of the row and takes the whole width.
 *
 * The step is 760px, not the 785px it was tuned to against the old 104rem
 * measure. At 92rem the split hero gives the composition 767px at a 1400px
 * viewport, so a 785px step hid this nav and the chief-complaint column
 * across 1400–1430 — i.e. the content got *sparser* as the window got
 * wider, which is the wrong direction. 760 also puts the portal row on the
 * same step as the counter row and the panel band, so the composition
 * switches to its wide layout in one move rather than three.
 */
function PortalNav() {
  return (
    <div className="doc-hero-card hidden p-[1.15em] @min-[760px]:block">
      <span className="flex items-center">
        <DoctorWordmark className="text-[1.5em]" />
      </span>
      <span className="mt-[1.25em] block text-[0.78em] font-bold uppercase tracking-[0.1em] text-[var(--mr-slate)]">
        {doctorHeroPortal.label}
      </span>

      <div className="mt-[0.7em] flex flex-col gap-[0.2em]">
        {doctorHeroPortal.nav.map((item) => {
          const Icon = NAV_ICONS[item.icon];
          return (
            <span
              key={item.label}
              className={[
                "flex items-center gap-[0.55em] rounded-[0.6em] px-[0.7em] py-[0.58em] text-[0.92em] leading-tight",
                item.current
                  ? "bg-[var(--mr-green-deep)] font-semibold text-white"
                  : "text-[var(--mr-slate)]",
              ].join(" ")}
            >
              <Icon className="size-[1.25em] shrink-0" strokeWidth={1.9} />
              <span className="truncate">{item.label}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Column widths are `fr` so they hold at any width, and the ratios are set by
 * what each column's longest string actually measures at the 0.92em cell size
 * rather than by the reference's pixel widths — the status column, whose pill
 * reads "In Consultation", is the one that binds.
 *
 * Which columns are drawn narrows with the *composition's* width. Age/Gender
 * goes first: it is the one column carrying nothing the rest of the row does
 * not already imply. The chief complaint goes next because it is the widest.
 */
const TABLE_COLUMNS =
  "grid grid-cols-[0.5fr_1.25fr_0.75fr_1.6fr] @min-[560px]:grid-cols-[0.5fr_1.4fr_0.8fr_1.25fr_1fr] @min-[760px]:grid-cols-[0.5fr_1.2fr_1.75fr_0.6fr_1.12fr_0.85fr]";

function PatientsPanel() {
  const { columns, rows, title, subtitle, count, filter } = doctorHeroPortal;

  return (
    <div className="doc-hero-card p-[1.15em]">
      <span className="block text-[1.3em] font-bold tracking-[-0.02em] text-[var(--mr-navy)]">
        {title}
      </span>
      <span className="mt-[0.3em] block text-[0.92em] leading-snug text-[var(--mr-slate)]">
        {subtitle}
      </span>

      <div className="mt-[0.7em] flex items-center justify-between gap-[1em]">
        <span className="text-[0.9em] text-[var(--mr-slate)]">{count}</span>
        <span className="flex items-center gap-[0.5em] rounded-[0.65em] border border-[var(--mr-border)] px-[0.8em] py-[0.5em] text-[0.88em] font-semibold text-[var(--mr-navy)]">
          {filter}
          <ChevronDown className="size-[1.15em] shrink-0 text-[var(--mr-slate)]" strokeWidth={2} />
        </span>
      </div>

      <div className="mt-[0.55em]">
        <span
          className={`${TABLE_COLUMNS} items-center gap-[0.55em] rounded-[0.5em] bg-[#F6F8FA] px-[0.8em] py-[0.5em] text-[0.78em] font-semibold uppercase tracking-[0.06em] text-[var(--mr-slate)]`}
        >
          <span>{columns.token}</span>
          <span>{columns.patient}</span>
          <span className="hidden @min-[760px]:block">{columns.complaint}</span>
          <span>{columns.time}</span>
          <span className="text-center">{columns.status}</span>
          <span className="hidden text-right @min-[560px]:block">{columns.actions}</span>
        </span>

        {rows.map((row) => (
          <span
            key={row.token}
            className={`${TABLE_COLUMNS} items-center gap-[0.55em] px-[0.8em] py-[0.55em] text-[0.92em]`}
          >
            <span className="text-[var(--mr-slate)]">{row.token}</span>
            <span className="truncate font-bold text-[var(--mr-navy)]">{row.name}</span>
            <span className="hidden truncate text-[var(--mr-slate)] @min-[760px]:block">
              {row.complaint}
            </span>
            <span className="whitespace-nowrap text-[var(--mr-slate)]">{row.time}</span>
            <span className="flex justify-center">
              <StatusPill status={row.status} />
            </span>
            {/* The button alone. The reference also draws a "Details" link and
                a dismiss cross per row; at this type size the three together
                need ~150px the column does not have, and the button is the
                only one of them that says what the portal is for. */}
            <span className="hidden items-center justify-end @min-[560px]:flex">
              <span
                className={[
                  "flex items-center gap-[0.35em] whitespace-nowrap rounded-full px-[0.85em] py-[0.45em] text-[0.88em] font-semibold text-white",
                  row.action === "Continue" ? "bg-[var(--mr-green-ink)]" : "bg-[var(--mr-green-deep)]",
                ].join(" ")}
              >
                {row.action === "Continue" ? null : (
                  <Play className="size-[0.9em] shrink-0 fill-current" strokeWidth={0} />
                )}
                {row.action}
              </span>
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * The three status tones the portal uses, in the reference's own colours.
 *
 * `0.89em` is read against a 0.92em row, so the pill lands at 0.82em of the
 * composition's base either way it is used — 11.5px, above the floor.
 */
function StatusPill({ status }) {
  const pending = status === "Pending";
  return (
    <span
      className={[
        "whitespace-nowrap rounded-full px-[0.7em] py-[0.3em] text-[0.89em] font-semibold",
        pending
          ? "bg-[#FFF3E4] text-[#C2410C]"
          : "bg-[var(--mr-mint)] text-[var(--mr-green-ink)]",
      ].join(" ")}
    >
      {status}
    </span>
  );
}

/* ------------------------------------------------------------- chat card */

function ChatCard({ className = "" }) {
  return (
    <div className={`doc-hero-card flex flex-col overflow-hidden ${className}`}>
      <div className="flex items-center gap-[0.6em] px-[0.85em] py-[0.6em]">
        <span className="grid size-[2.35em] shrink-0 place-items-center rounded-full bg-[#25D366]">
          <WhatsAppGlyph className="size-[1.45em] text-white" />
        </span>
        <span className="min-w-0">
          <span className="flex items-center gap-[0.35em]">
            <span className="truncate text-[1em] font-bold leading-tight text-[var(--mr-navy)]">
              {doctorHeroChat.title}
            </span>
            <VerifiedGlyph className="size-[0.85em] shrink-0" />
          </span>
          <span className="mt-[0.1em] block text-[0.82em] leading-tight text-[var(--mr-slate)]">
            {doctorHeroChat.status}
          </span>
        </span>
      </div>

      {/* `justify-end`, not `justify-between`: when a sibling panel is the
          taller one, spreading four bubbles across the leftover height is what
          made this card read airier than its neighbours. Bottom-aligned also
          matches how a real thread sits above its composer. */}
      <div className="flex flex-1 flex-col justify-end gap-[0.5em] bg-[#FBFCFD] px-[0.85em] py-[0.7em]">
        {doctorHeroChat.messages.map((message) => {
          const outgoing = message.side === "out";
          return (
            <span
              key={message.text}
              className={[
                "max-w-[88%] rounded-[0.7em] px-[0.7em] py-[0.45em] text-[0.92em] leading-[1.35] text-[var(--mr-navy)]",
                outgoing ? "self-end bg-[#E7F6E8]" : "self-start bg-[#EDF1F5]",
              ].join(" ")}
            >
              {message.emoji ? <span className="mr-[0.35em]">{message.emoji}</span> : null}
              {message.text}
              {/* 0.85em of a 0.92em bubble — 0.78em of the base, the floor. */}
              <span className="mt-[0.15em] flex items-center justify-end gap-[0.35em] text-[0.85em] leading-none text-[var(--mr-slate)]">
                {message.time}
                {outgoing ? (
                  <CheckCheck className="size-[1.25em] shrink-0 text-[#3B82F6]" strokeWidth={2.4} />
                ) : null}
              </span>
            </span>
          );
        })}
      </div>

      <div className="flex items-center gap-[0.55em] px-[0.85em] py-[0.55em]">
        <span className="flex min-w-0 flex-1 items-center gap-[0.5em] rounded-full border border-[var(--mr-border)] px-[0.75em] py-[0.45em]">
          <Smile className="size-[1.15em] shrink-0 text-[var(--mr-slate)]" strokeWidth={1.8} />
          <span className="min-w-0 flex-1 truncate text-[0.9em] text-[var(--mr-slate)]">
            {doctorHeroChat.composer}
          </span>
          <Paperclip className="size-[1.1em] shrink-0 text-[var(--mr-slate)]" strokeWidth={1.8} />
          <Sticker className="size-[1.1em] shrink-0 text-[var(--mr-slate)]" strokeWidth={1.8} />
        </span>
        <span className="grid size-[2.15em] shrink-0 place-items-center rounded-full bg-[var(--mr-green-deep)]">
          <Mic className="size-[1.1em] text-white" strokeWidth={2} />
        </span>
      </div>
    </div>
  );
}

function VerifiedGlyph({ className }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden className={className}>
      <circle cx="10" cy="10" r="10" fill="var(--mr-green)" />
      <path
        d="m6 10.3 2.6 2.6L14 7.4"
        fill="none"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* --------------------------------------------------------------- counters */

const KPI_ICONS = { users: Users, check: Check, clock: Clock, alert: AlertCircle };

/**
 * Plate and glyph per tone. The four are deliberately *not* all brand green:
 * the reference colour-codes them by what the counter means — neutral, good,
 * live, needs attention — which is the only thing making the row scannable.
 */
const KPI_TONES = {
  blue: "bg-[#E4F0FB] text-[#2563EB]",
  green: "bg-[var(--mr-mint)] text-[var(--mr-green-ink)]",
  amber: "bg-[#FEF3E2] text-[#D97706]",
  red: "bg-[#FDECEC] text-[#DC2626]",
};

const KPI_NOTE_TONES = {
  green: "text-[var(--mr-green-ink)]",
  link: "text-[#0369A1]",
};

function KpiRow() {
  return (
    <div className="grid grid-cols-2 gap-[1.05em] @min-[480px]:grid-cols-3 @min-[760px]:grid-cols-[repeat(4,minmax(0,1fr))_1.15fr] @min-[760px]:gap-[0.85em]">
      {doctorHeroKpis.map((kpi) => {
        const Icon = KPI_ICONS[kpi.icon];
        return (
          <div key={kpi.label} className="doc-hero-card p-[1.05em]">
            <span className={`grid size-[2.3em] place-items-center rounded-[0.7em] ${KPI_TONES[kpi.tone]}`}>
              <Icon className="size-[1.25em]" strokeWidth={2.2} />
            </span>
            <span className="mt-[0.65em] block text-[2.2em] font-extrabold leading-none tracking-[-0.03em] text-[var(--mr-navy)]">
              {kpi.value}
            </span>
            <span className="mt-[0.45em] block text-[0.92em] leading-tight text-[var(--mr-slate)]">
              {kpi.label}
            </span>
            <span className={`mt-[0.3em] block text-[0.85em] font-semibold leading-tight ${KPI_NOTE_TONES[kpi.noteTone]}`}>
              {kpi.note}
            </span>
          </div>
        );
      })}

      {/* Spans two tracks until the row is five wide, so the four counters
          plus this one always fill their rows rather than leaving a hole at
          the two- and three-column steps. */}
      <div className="doc-hero-card relative col-span-2 overflow-hidden p-[1.05em] @min-[760px]:col-span-1">
        <span className="block text-[0.95em] font-bold leading-tight text-[var(--mr-navy)]">
          {doctorHeroEarnings.title}
        </span>
        <span className="mt-[0.7em] block text-[1.9em] font-extrabold leading-none tracking-[-0.03em] text-[var(--mr-green-ink)]">
          {doctorHeroEarnings.value}
        </span>
        <span className="mt-[0.4em] block text-[0.85em] font-semibold leading-tight text-[var(--mr-green-ink)]">
          {doctorHeroEarnings.note}
        </span>
        <Sparkline className="pointer-events-none absolute inset-x-0 bottom-0 h-[3em] w-full" />
      </div>
    </div>
  );
}

/**
 * The earnings trend. Hand-authored rather than a charting dependency: it is
 * one 11-point line inside a decorative mock and carries no data a reader can
 * act on.
 */
function Sparkline({ className }) {
  return (
    <svg viewBox="0 0 160 48" fill="none" preserveAspectRatio="none" aria-hidden className={className}>
      <path
        d="M0 42 L18 39 L34 41 L52 35 L70 37 L88 30 L104 33 L120 24 L136 27 L150 12 L160 4"
        stroke="var(--mr-green-2)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.75"
      />
    </svg>
  );
}

/* ----------------------------------------------------------------- panels */

function PanelHead({ title, link }) {
  return (
    <span className="flex items-baseline justify-between gap-[0.8em]">
      <span className="text-[1.05em] font-bold leading-tight text-[var(--mr-navy)]">{title}</span>
      <span className="shrink-0 whitespace-nowrap text-[0.88em] font-semibold text-[var(--mr-green-ink)]">
        {link}
      </span>
    </span>
  );
}

function UpcomingPanel() {
  return (
    <div className="doc-hero-card p-[1.15em]">
      <PanelHead title={doctorHeroUpcoming.title} link={doctorHeroUpcoming.link} />

      <div className="mt-[0.9em] flex flex-col gap-[0.9em]">
        {doctorHeroUpcoming.rows.map((row) => (
          /* Two lines, not four columns. The panel is ~210px of text wide at
             the three-across step and the row's four fields need ~290px at a
             readable size; the earlier single line fitted only because the
             name was truncated to a few characters. Name and status lead,
             time and specialty sit under them as one metadata line. */
          <span key={row.time} className="block text-[0.92em] leading-tight">
            <span className="flex items-center justify-between gap-[0.6em]">
              <span className="truncate font-bold text-[var(--mr-navy)]">{row.name}</span>
              <StatusPill status={row.status} />
            </span>
            <span className="mt-[0.4em] block truncate text-[0.88em] text-[var(--mr-slate)]">
              {row.time} · {row.specialty}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

const ACTIVITY_ICONS = { calendar: CalendarDays, rupee: IndianRupee, bell: Bell };

const ACTIVITY_TONES = {
  green: "bg-[var(--mr-mint)] text-[var(--mr-green-ink)]",
  amber: "bg-[#FEF3E2] text-[#D97706]",
};

function ActivityPanel() {
  return (
    <div className="doc-hero-card p-[1.15em]">
      <PanelHead title={doctorHeroActivity.title} link={doctorHeroActivity.link} />

      <div className="mt-[0.9em] flex flex-col gap-[0.9em]">
        {doctorHeroActivity.rows.map((row) => {
          const Icon = ACTIVITY_ICONS[row.icon];
          return (
            <span key={row.time} className="flex items-start gap-[0.7em]">
              <span
                className={`grid size-[2.2em] shrink-0 place-items-center rounded-[0.7em] ${ACTIVITY_TONES[row.tone]}`}
              >
                <Icon className="size-[1.2em]" strokeWidth={2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-[0.6em]">
                  <span className="truncate text-[0.95em] font-bold text-[var(--mr-navy)]">
                    {row.title}
                  </span>
                  <span className="shrink-0 text-[0.82em] text-[var(--mr-slate)]">{row.time}</span>
                </span>
                <span className="mt-[0.25em] block text-[0.9em] leading-snug text-[var(--mr-slate)]">
                  {row.body}
                </span>
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
