import { History, LayoutDashboard, ListChecks, Settings, UserRound, Users } from "lucide-react";
import { doctorDashboardMock as mock } from "@/data/doctor-content.js";
import { DoctorWordmark, Stars } from "./DoctorBrand.jsx";

const NAV_ICONS = {
  grid: LayoutDashboard,
  users: Users,
  list: ListChecks,
  history: History,
  profile: UserRound,
  settings: Settings,
};

const STAT_TONES = {
  green: { text: "text-[var(--mr-green-ink)]", plate: "bg-[var(--mr-mint)]" },
  amber: { text: "text-[var(--mr-amber)]", plate: "bg-[#FEF3E2]" },
  red: { text: "text-[#B91C1C]", plate: "bg-[#FDECEC]" },
};

/**
 * The doctor portal, drawn.
 *
 * The pack's `real-product/overview.webp` is the genuine article and is
 * shipped alongside this page, but it is a capture of an empty out-of-hours
 * account — every counter reads 0 and the appointments panel says "Nothing
 * scheduled" — behind browser chrome and a screen-recorder overlay. Dropping
 * it here would argue the opposite of the section it illustrates. This mock
 * keeps the real portal's navigation, section titles and column order and
 * fills them with the design reference's figures.
 *
 * Sized off its own container rather than the viewport (`cqw` with a clamp,
 * everything inside in `em`), so it scales as one object the way a screenshot
 * would instead of reflowing into a broken dashboard at tablet width. The
 * container declaration sits on the outer wrapper and the `cqw` reader one
 * level in: an element that declares a container cannot query it, and the
 * fallback is the viewport, which is not what any of this is measured against.
 */
export function DashboardMock() {
  return (
    <div aria-hidden className="[container-type:inline-size]">
      <div
        className="overflow-hidden rounded-[1.6em] border border-[var(--mr-border)] bg-white shadow-[0_18px_50px_rgb(15_23_42/0.10)]"
        style={{ fontSize: "clamp(8px, 1.62cqw, 12px)" }}
      >
        <div className="grid grid-cols-[27%_minmax(0,1fr)]">
          <Sidebar />
          <Main />
        </div>
      </div>
    </div>
  );
}

function Sidebar() {
  return (
    <div className="border-r border-[var(--mr-border)] p-[1.1em]">
      <span className="flex items-center">
        <DoctorWordmark className="text-[1.15em]" />
      </span>

      <div className="mt-[1.4em] flex flex-col gap-[0.15em]">
        {mock.nav.map((item) => {
          const Icon = NAV_ICONS[item.icon];
          return (
            <span
              key={item.label}
              className={[
                "flex items-center gap-[0.55em] rounded-[0.5em] px-[0.6em] py-[0.55em] text-[0.95em] leading-tight",
                item.current
                  ? "bg-[var(--mr-mint)] font-semibold text-[var(--mr-green-ink)]"
                  : "text-[var(--mr-slate)]",
              ].join(" ")}
            >
              <Icon className="size-[1.25em] shrink-0" strokeWidth={2} />
              <span className="truncate">{item.label}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

function Main() {
  return (
    <div className="p-[1.3em]">
      <span className="block text-[1.55em] font-extrabold tracking-[-0.02em] text-[var(--mr-navy)]">
        {mock.title}
      </span>
      <span className="mt-[0.25em] block text-[0.9em] text-[var(--mr-slate)]">{mock.date}</span>

      <div className="mt-[1.1em] grid grid-cols-4 rounded-[0.9em] border border-[var(--mr-border)] py-[0.9em]">
        {mock.stats.map((stat, index) => {
          const tone = STAT_TONES[stat.tone];
          return (
            <span
              key={stat.label}
              className={[
                "flex flex-col items-center gap-[0.4em] px-[0.4em] text-center",
                index > 0 && "border-l border-[var(--mr-border)]",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <span
                className={`grid size-[2.1em] place-items-center rounded-full text-[1.15em] font-extrabold ${tone.plate} ${tone.text}`}
              >
                {stat.value}
              </span>
              <span className="text-[0.85em] leading-tight text-[var(--mr-slate)]">{stat.label}</span>
            </span>
          );
        })}
      </div>

      <div className="mt-[0.9em] rounded-[0.9em] border border-[var(--mr-border)] p-[0.9em]">
        <span className="flex items-baseline justify-between gap-[1em]">
          <span className="text-[1.05em] font-bold text-[var(--mr-navy)]">
            {mock.appointments.title}
          </span>
          <span className="text-[0.8em] font-semibold text-[var(--mr-green-ink)]">
            {mock.appointments.link}
          </span>
        </span>

        <div className="mt-[0.35em] flex flex-col">
          {mock.appointments.rows.map((row) => (
            <span
              key={row.time}
              className="grid grid-cols-[3.6fr_3.6fr_4fr_2.2fr_3.4fr] items-center gap-[0.4em] border-t border-[var(--mr-border)] py-[0.7em] text-[0.9em]"
            >
              <span className="text-[var(--mr-slate)]">{row.time}</span>
              <span className="font-semibold text-[var(--mr-navy)]">{row.name}</span>
              <span className="text-[var(--mr-slate)]">{row.specialty}</span>
              <span className="font-semibold text-[var(--mr-navy)]">{row.fee}</span>
              <span
                className={[
                  "justify-self-end rounded-full px-[0.7em] py-[0.28em] text-[0.85em] font-semibold",
                  row.status === "Confirmed"
                    ? "bg-[var(--mr-mint)] text-[var(--mr-green-ink)]"
                    : "bg-[#FEEDE9] text-[#C2410C]",
                ].join(" ")}
              >
                {row.status}
              </span>
            </span>
          ))}
        </div>
      </div>

      <div className="mt-[0.9em] grid grid-cols-2 gap-[0.9em]">
        <span className="flex flex-col rounded-[0.9em] border border-[var(--mr-border)] p-[0.9em]">
          <span className="text-[1.05em] font-bold text-[var(--mr-navy)]">{mock.earnings.title}</span>
          <span className="mt-[0.5em] text-[1.9em] font-extrabold tracking-[-0.03em] text-[var(--mr-green-ink)]">
            {mock.earnings.value}
          </span>
          <span className="mt-[0.35em] text-[0.85em] text-[var(--mr-slate)]">
            <span className="font-semibold text-[var(--mr-green-ink)]">{mock.earnings.delta}</span>{" "}
            {mock.earnings.deltaSuffix}
          </span>
          <Sparkline className="mt-[0.8em] h-[3.2em] w-full" />
        </span>

        <span className="flex flex-col rounded-[0.9em] border border-[var(--mr-border)] p-[0.9em]">
          <span className="text-[1.05em] font-bold text-[var(--mr-navy)]">
            {mock.satisfaction.title}
          </span>
          <span className="mt-[0.5em] text-[1.9em] font-extrabold leading-none tracking-[-0.03em] text-[var(--mr-navy)]">
            {mock.satisfaction.value}
            <span className="text-[0.55em] font-bold text-[var(--mr-slate)]">
              {mock.satisfaction.scale}
            </span>
          </span>
          <span className="mt-[0.35em] text-[0.85em] text-[var(--mr-slate)]">
            {mock.satisfaction.caption}
          </span>
          <span className="mt-auto pt-[0.8em]">
            <Stars count={mock.satisfaction.rating} className="size-[1.15em]" />
          </span>
        </span>
      </div>
    </div>
  );
}

/**
 * The earnings trend. A hand-authored path rather than a chart library —
 * it carries no data a reader can act on, it is inside an aria-hidden mock,
 * and a charting dependency for one 12-point line is not a trade worth making.
 */
function Sparkline({ className }) {
  const line = "M2 46 L16 40 L30 43 L44 33 L58 36 L72 28 L86 31 L100 20 L114 24 L128 10 L140 4";
  return (
    <svg viewBox="0 0 142 50" fill="none" preserveAspectRatio="none" aria-hidden className={className}>
      <path d={`${line} L140 50 L2 50 Z`} fill="var(--mr-mint)" />
      <path d={line} stroke="var(--mr-green)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
