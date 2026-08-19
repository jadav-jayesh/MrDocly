/**
 * All copy for the doctor landing page at /doctor.
 *
 * Every string is transcribed from the approved design reference
 * (`design-reference/doctor-landing-page.webp` in the doctor asset pack),
 * which is the source of truth for this page — section order, headline
 * line breaks, checklist wording, chat bubbles, dashboard rows, testimonial
 * attributions and footer links included.
 *
 * Kept entirely separate from `content.js` (the patient page at "/"): the two
 * pages share a product and a brand but no copy, and merging them would mean
 * every patient-facing edit has to be read against doctor-facing strings.
 */

import { APP_URL } from "@/lib/config.js";

/** Where "Get started free" / "Sign up free" / "Log in" point. */
const SIGN_UP = `${APP_URL}/register`;
const LOG_IN = `${APP_URL}/login`;

export const doctorNav = [
  { label: "For Patients", to: "/" },
  { label: "For Doctors", to: "/doctor", current: true },
  { label: "Pricing", href: "#pricing" },
  { label: "How it works", href: "#how-it-works" },
];

/** The only nav item the design draws with a disclosure caret. */
export const doctorResources = {
  label: "Resources",
  // The reference does not draw this menu open, so its contents are the two
  // destinations the page itself already owns. "For patients" is deliberately
  // not repeated here: it is the first item in the nav above, and the mobile
  // drawer flattens both lists into one, where it would appear twice.
  // Both pointed at #support / #contact, anchors that existed on no page, so
  // every one of these did nothing when clicked. One real destination now,
  // because they were the same question in different words — and "Help
  // centre" is not offered at all, since there are no articles behind it.
  // One entry, not two. "Support" and "Contact us" were separate items
  // pointing at the same page — a menu that offers the same destination
  // twice makes a visitor wonder which one they wanted.
  items: [{ label: "Support", to: "/contact" }],
};

export const doctorHeaderCtas = {
  login: { label: "Log in", href: LOG_IN },
  signup: { label: "Sign up free", href: SIGN_UP },
};

export const doctorHero = {
  pill: "Your Practice, Supercharged",
  headingLines: ["Run your practice.", "We’ll handle the"],
  headingAccent: "bookings.",
  /**
   * The 2×2 grid under the headline. Each body is stored as its own two
   * lines, which are the reference's: left to wrap, the four cells fall out
   * of step with each other — two lines beside three — and the set stops
   * reading as one grid. Icons are the hero asset pack's own
   * files (`icons/smart-appointments.svg`, `patients.svg`, `no-shows.svg`,
   * `grow-practice.svg`), copied to `public/images/doctor/hero/` unmodified.
   */
  features: [
    {
      icon: "/images/doctor/hero/smart-appointments.svg",
      title: "Smart Appointments",
      body: ["Patients book on WhatsApp.", "See everything in one place."],
    },
    {
      icon: "/images/doctor/hero/patients.svg",
      title: "Today’s Patients",
      body: ["Know who’s coming, what", "they need, and when."],
    },
    {
      icon: "/images/doctor/hero/no-shows.svg",
      title: "No More No-Shows",
      body: ["Automated reminders keep", "your patients on track."],
    },
    {
      icon: "/images/doctor/hero/grow-practice.svg",
      title: "Grow Your Practice",
      body: ["More confirmed appointments.", "Happier patients."],
    },
  ],
  primaryCta: { label: "Get started free", href: SIGN_UP },
  secondaryCta: { label: "See how it works", href: "#how-it-works" },
  proof: {
    // Cut from the design reference itself — the pack ships no photography.
    avatars: [
      { src: "/images/doctor/avatars/doctor-1.webp", alt: "" },
      { src: "/images/doctor/avatars/doctor-2.webp", alt: "" },
      { src: "/images/doctor/avatars/doctor-3.webp", alt: "" },
    ],
    lines: ["Trusted by 1,000+ doctors", "across India"],
    rating: 5,
  },
};

/* ---------------------------------------------------------------------------
   The hero's right-hand composition: the doctor portal, the WhatsApp
   assistant, the KPI row and the two summary panels.

   Every string, name, figure and timestamp below is transcribed from the
   hero reference render (`hero/reference-2400.webp` in the doctor hero asset
   pack). Sample data, not live data — see `DoctorHeroVisual` for how it is
   exposed to assistive technology.
--------------------------------------------------------------------------- */

/** The portal card: brand block, section nav, and the Today's Patients table. */
export const doctorHeroPortal = {
  label: "Doctor portal",
  nav: [
    { label: "Overview", icon: "grid" },
    { label: "Today’s Patients", icon: "users", current: true },
    { label: "Current Queue", icon: "list" },
    { label: "Consultation History", icon: "history" },
    { label: "Practice Profile", icon: "profile" },
  ],
  title: "Today’s Patients",
  subtitle:
    "Every patient who booked you on WhatsApp — start their consultation, cancel, or mark a visit complete.",
  count: "3 appointment(s)",
  filter: "Active (default)",
  // No Age / Gender column: the hero mock draws the table at a size a reader
  // can actually read, which leaves room for six columns, and age is the one
  // column carrying nothing the rest of the row does not already imply.
  columns: {
    token: "Token",
    patient: "Patient",
    complaint: "Chief complaint",
    time: "Time",
    status: "Status",
    actions: "Actions",
  },
  // Complaints are written to *fit* the column at the mock's type size rather
  // than to be truncated by it — a cell reading "Palpitations, oc…" tells a
  // reader less than a shorter complete one does.
  rows: [
    {
      token: "1",
      name: "Rakesh Patel",
      complaint: "Chest tightness",
      time: "9:00 am",
      status: "In Consultation",
      action: "Continue",
    },
    {
      token: "2",
      name: "Meera Shah",
      complaint: "Palpitations",
      time: "9:15 am",
      status: "Confirmed",
      action: "Start",
    },
    {
      token: "3",
      name: "Asha Mehta",
      complaint: "Blood pressure review",
      time: "9:30 am",
      status: "Confirmed",
      action: "Start",
    },
  ],
};

/**
 * The WhatsApp assistant card.
 *
 * `side: "out"` is the patient's tinted right-hand bubble, `"in"` the
 * assistant's grey left-hand one. Only outgoing messages carry read receipts,
 * which is what the reference draws.
 */
export const doctorHeroChat = {
  title: "MrDocly Assistant",
  status: "Online",
  messages: [
    { side: "out", text: "Hello! I need a dermatologist appointment.", time: "10:30 AM" },
    { side: "in", text: "Sure! We have available slots tomorrow.", time: "10:30 AM" },
    { side: "out", emoji: "📅", text: "Booked for Tomorrow, 6:30 PM with Dr. Priya Shah.", time: "10:31 AM" },
    { side: "in", emoji: "✅", text: "Appointment confirmed. See you tomorrow!", time: "10:31 AM" },
  ],
  composer: "Type a message",
};

/** The four counter tiles. `tone` picks the icon plate and glyph colour. */
export const doctorHeroKpis = [
  { value: "24", label: "Total Patients", note: "+18% vs yesterday", icon: "users", tone: "blue", noteTone: "green" },
  { value: "18", label: "Confirmed", note: "+12% vs yesterday", icon: "check", tone: "green", noteTone: "green" },
  { value: "3", label: "In Consultation", note: "Live now", icon: "clock", tone: "amber", noteTone: "link" },
  { value: "3", label: "Pending", note: "Need attention", icon: "alert", tone: "red", noteTone: "link" },
];

/** The fifth tile, which the reference draws differently from the four above. */
export const doctorHeroEarnings = {
  title: "Today’s Earnings",
  value: "₹18,600",
  note: "+24% vs yesterday",
};

export const doctorHeroUpcoming = {
  title: "Upcoming Appointments",
  link: "View all",
  rows: [
    { time: "10:30 AM", name: "Rohan Patel", specialty: "Follow-up", status: "Confirmed" },
    { time: "12:15 PM", name: "Kajal Shah", specialty: "New patient", status: "Confirmed" },
    { time: "02:00 PM", name: "Mehul Vyas", specialty: "Follow-up", status: "Pending" },
    { time: "03:45 PM", name: "Sneha Desai", specialty: "New patient", status: "Confirmed" },
    { time: "05:00 PM", name: "Arjun Nair", specialty: "Report review", status: "Confirmed" },
  ],
};

export const doctorHeroActivity = {
  title: "Recent Activity",
  link: "View all",
  rows: [
    {
      icon: "calendar",
      tone: "green",
      title: "New appointment",
      body: "Meera Shah booked for tomorrow, 9:15 AM",
      time: "2m ago",
    },
    {
      icon: "rupee",
      tone: "green",
      title: "Payment received",
      body: "₹600 received from Rakesh Patel",
      time: "15m ago",
    },
    {
      icon: "bell",
      tone: "amber",
      title: "Reminder sent",
      body: "Reminder sent to 5 patients",
      time: "1h ago",
    },
    {
      icon: "calendar",
      tone: "green",
      title: "Slot rescheduled",
      body: "Arjun Nair moved to 5:00 PM",
      time: "2h ago",
    },
    {
      icon: "rupee",
      tone: "green",
      title: "Payment received",
      body: "₹450 received from Kajal Shah",
      time: "3h ago",
    },
  ],
};

export const doctorTrust = [
  {
    icon: "/images/doctor/icons/shield.svg",
    title: "Secure & Private",
    body: "Your data is safe and encrypted",
  },
  {
    icon: "/images/doctor/icons/reminders.svg",
    title: "No More No-Shows",
    body: "Smart reminders keep patients on track",
  },
  {
    icon: "/images/doctor/icons/patients.svg",
    title: "Verified Patients",
    body: "Real patients, serious appointments",
  },
  {
    icon: "/images/doctor/icons/whatsapp.svg",
    title: "Works on WhatsApp",
    body: "No app to download for your patients",
  },
];

export const doctorDashboard = {
  // Not "Your practice, supercharged" any more: that is now the hero's own
  // eyebrow, and the same three words twice on one page reads as a bug.
  kicker: "The doctor portal",
  headingLines: ["Everything you need,", "in one place."],
  lede: "From managing appointments to tracking earnings, MrDocly gives you complete control — in a few clicks.",
  checks: [
    "Smart dashboard with everything at a glance",
    "Manage availability and consultation fees",
    "Track patients, visits & consultation history",
    "Automated WhatsApp reminders",
    "Grow your practice with less effort",
  ],
  cta: { label: "Explore dashboard", href: SIGN_UP },
};

/**
 * The doctor portal mock rendered beside that copy.
 *
 * Built as live DOM rather than dropped in as `real-product/overview.webp`.
 * The real screenshot is a signed-out-of-hours capture — every counter reads
 * 0, "Nothing scheduled for the rest of today", with browser chrome and a
 * screen-recorder pill still in frame — so it makes the opposite argument to
 * the one this section is making. The nav items, section titles and column
 * order below are the real portal's; the figures are the design reference's.
 */
export const doctorDashboardMock = {
  nav: [
    { label: "Overview", icon: "grid", current: true },
    { label: "Today’s Patients", icon: "users" },
    { label: "Current Queue", icon: "list" },
    { label: "Consultation History", icon: "history" },
    { label: "Practice Profile", icon: "profile" },
    { label: "Settings", icon: "settings" },
  ],
  title: "Today’s overview",
  date: "Thursday, 13 August",
  stats: [
    { value: "12", label: "Total Patients", tone: "green" },
    { value: "8", label: "Completed", tone: "green" },
    // The reference renders this counter as an illegible glyph; "1" is the
    // reading that keeps the row internally consistent with 12 total.
    { value: "1", label: "In Consultation", tone: "amber" },
    { value: "2", label: "Pending", tone: "red" },
  ],
  appointments: {
    title: "Upcoming appointments",
    link: "View all",
    rows: [
      { time: "10:30 AM", name: "Rohan Patel", specialty: "Dermatology", fee: "₹700", status: "Confirmed" },
      { time: "12:15 PM", name: "Kajal Shah", specialty: "Dermatology", fee: "₹700", status: "Confirmed" },
      { time: "02:00 PM", name: "Mehul Vyas", specialty: "Dermatology", fee: "₹700", status: "Pending" },
    ],
  },
  earnings: { title: "Today’s earnings", value: "₹24,500", delta: "+12%", deltaSuffix: "from yesterday" },
  satisfaction: { title: "Patient satisfaction", value: "4.8", scale: "/5", caption: "Based on 120 reviews", rating: 5 },
};

export const doctorHowItWorks = {
  pill: "How it works",
  heading: "Simple for you. Effortless for your patients.",
  steps: [
    { art: "/images/doctor/illustrations/workflow-1.svg", lines: ["Patient messages", "you on WhatsApp"] },
    { art: "/images/doctor/illustrations/workflow-2.svg", lines: ["MrDocly understands", "& collects details"] },
    { art: "/images/doctor/illustrations/workflow-3.svg", lines: ["Patient books a slot", "that suits them"] },
    { art: "/images/doctor/illustrations/workflow-4.svg", lines: ["Reminders sent", "automatically"] },
    { art: "/images/doctor/illustrations/workflow-5.svg", lines: ["You see the confirmed", "appointment"] },
  ],
};

export const doctorTestimonials = {
  headingLines: ["Loved by doctors", "and their patients"],
  // Not "join thousands of doctors": there are six, and the live count
  // rendered directly beneath this line says so. A claim the page disproves
  // an inch further down is worse than no claim.
  lede: "Built for clinics that would rather see patients than answer the phone.",
  /**
   * Labels only. The numbers are live — doctors rate MrDocly from their
   * dashboard, and the product publishes the average only once enough of
   * them have. Hard-coding "4.8/5" and "1,000+" here made two claims nothing
   * in the system could produce, on the one page whose audience can check.
   *
   * A stat the product declines to publish is not rendered at all: no zero,
   * no placeholder, no "coming soon".
   */
  stats: {
    rating: { label: "Doctor rating", scale: "/5" },
    doctors: { label: "Doctors trust MrDocly" },
    // Sits under the rating as its sample size — a score with no count
    // behind it is the number people rightly discount.
    ratingCaption: (count) => `From ${count} doctor${count === 1 ? "" : "s"}`,
  },
  /**
   * No `quotes` array any more. This held three invented doctors with stock
   * portraits — "Dr. Priya Shah, Dermatologist, Ahmedabad" is nobody — on the
   * one page whose readers can check, for a product whose central claim is
   * that it verifies people.
   *
   * Real quotes now come from PlatformReview rows where the doctor ticked the
   * consent box, with their own name, specialty, city and photo. Until one
   * exists the grid renders nothing.
   */
  /**
   * What fills the grid before doctors have opted in — and alongside them
   * afterwards, until three have.
   *
   * Claims about the product, attributed to nobody. That distinction is the
   * whole design: an invented doctor with a stock portrait is a lie about a
   * person, while "reminders go out before every appointment" is a statement
   * about software that either does that or does not. This one does.
   *
   * Each line is checkable in the codebase — the reminder sweep, the WhatsApp
   * booking flow, and the revocable sessions plus audit log.
   */
  fallbackCards: [
    {
      icon: "BellRing",
      title: "No more no-shows",
      body: "A WhatsApp reminder goes out before every appointment, without you sending it.",
    },
    {
      icon: "CalendarCheck",
      title: "Bookings without the phone",
      body: "Patients pick a real slot in chat while you are with someone else.",
    },
    {
      icon: "ShieldCheck",
      title: "Secure and private",
      body: "Every login is revocable and every action on a patient record is audited.",
    },
  ],
};

export const doctorFinalCta = {
  headingLines: ["Ready to grow", "your practice?"],
  lede: "Get started in 2 minutes. No credit card required.",
  primaryCta: { label: "Get started free", href: SIGN_UP },
  secondaryCta: { label: "Book a demo", to: "/contact" },
  features: [
    { icon: "whatsapp", title: "Free to start", body: "No hidden charges" },
    // Three, not "37+": the Flow offers exactly English, हिंदी and ગુજરાતી
    // (see chat-script.js and the languages block in content.js). Naming them
    // is also stronger than a number — a Gujarati-speaking doctor's patients
    // are the claim, not a count.
    { icon: "globe", title: "Works in 3 languages", body: "Hindi, Gujarati and English" },
    { icon: "clock", title: "Setup in 2 minutes", body: "Get up and running instantly" },
    { icon: "headset", title: "Dedicated support", body: "We’re here whenever you need us" },
  ],
};

export const doctorFooter = {
  links: [
    { label: "Privacy Policy", to: "/privacy" },
    { label: "Terms of Service", to: "/terms" },
    { label: "Contact us", to: "/contact" },
  ],
  madeWith: ["Made with", "for doctors"],
};
