/**
 * All page copy, in one file.
 *
 * Every string below is transcribed from the approved landing-page design
 * (Landing.png) — headline, eyebrow labels, checklist bullets, chat bubbles,
 * FAQ questions, city names and footer links included. The design is the
 * source of truth: if a line differs from what a component would "prefer",
 * the design wins.
 */

import { APP_URL } from "@/lib/config.js";

/**
 * Two page destinations, not a mix of a page and an anchor.
 *
 * "For Patients" used to be `#for-patients`, which scrolled a visitor already
 * on the patient page down to the audience panel halfway through it. Sitting
 * beside "For Doctors" — a real route — it reads as the other half of a pair
 * of tabs, so tapping it landing you mid-page looked like a broken link
 * rather than an anchor doing its job.
 *
 * Both are `to` routes now, and `Header.jsx` marks whichever one matches the
 * current path. The `#for-patients` and `#for-doctors` anchors still exist on
 * the audience panels for the CTAs further down the page that point at them.
 */
export const nav = [
  // `alsoActiveOn` keeps the patient tab lit on the doctor *directory*
  // (/doctors), which is patient-facing content reached from this page — as
  // opposed to /doctor, the B2B pitch, which is the other tab.
  { label: "For Patients", to: "/", alsoActiveOn: ["/doctors"] },
  { label: "For Doctors", to: "/doctor" },
];

export const hero = {
  eyebrow: "No app. No forms. Just WhatsApp.",
  headingLine1: "A Smarter Way to",
  headingLine2: "Book Your Doctor",
  headingAccent: "on WhatsApp.",
  lede: "Patients simply message MrDocly on WhatsApp. Our AI agent assistant understands what they need, finds the right doctor, checks availability, and handles the booking — no app, no forms, no account.",
  primaryCta: {
    label: "Book on WhatsApp",
    message: "Hi MrDocly 👋 Let's book my appointment!",
  },
  secondaryCta: { label: "See how it works", href: "#how-it-works" },
  assurances: [
    { icon: "Smartphone", label: "No app" },
    { icon: "ClipboardX", label: "No forms" },
    { icon: "UserX", label: "No account" },
    { icon: "BadgeCheck", label: "Verified doctors" },
    { icon: "Languages", label: "Hindi · Gujarati · English" },
  ],
  qr: {
    heading: "Scan to start on\nWhatsApp",
    caption: "Open WhatsApp, scan\nand start chatting.",
  },
};

/** The row of five pills that sits across the seam between the hero and the
 * rest of the page. */
export const trustStrip = [
  { icon: "Users", label: "Trusted by patients" },
  { icon: "Lock", label: "Secure & private" },
  { icon: "ShieldCheck", label: "Verified doctors only" },
  { icon: "Zap", label: "Instant confirmations" },
  { icon: "whatsapp", label: "Reminders on WhatsApp" },
];

export const bookingProcess = {
  kicker: "How it works",
  heading: "From one WhatsApp message to a confirmed appointment",
  steps: [
    {
      number: "01",
      icon: "whatsapp",
      title: "Patient starts\non WhatsApp",
      body: "Scan the QR code or click the button.",
    },
    {
      number: "02",
      icon: "MessageCircleMore",
      title: "MrDocly understands\nthe request",
      body: "Our assistant collects the right details.",
    },
    {
      number: "03",
      icon: "Stethoscope",
      title: "Find the right doctor",
      body: "We match with the right specialist and check availability.",
    },
    {
      number: "04",
      icon: "CalendarDays",
      title: "Choose a slot",
      body: "Patient picks a convenient day and time.",
    },
    {
      number: "05",
      icon: "CreditCard",
      title: "Confirm & pay",
      body: "Confirm the appointment and complete the payment.",
    },
    {
      number: "06",
      icon: "CircleCheck",
      title: "Appointment confirmed",
      body: "We send confirmation and reminders on WhatsApp.",
    },
  ],
};

/**
 * The verified-doctor section. Copy only — every doctor, specialty, fee and
 * slot on screen is live data from the product's API (`/api/doctors`), which
 * is why there is no `doctors: [...]` array here. A hard-coded list would go
 * stale the moment an admin verified someone, and this is the one section on
 * the page making a checkable factual claim about real people.
 */
export const topDoctors = {
  kicker: "Top doctors on MrDocly",
  heading: "Consult India's top",
  headingAccent: "verified doctors",
  lede: "Experienced. Trusted. Just a message away.",
  allFilterLabel: "All Specialties",
  viewAllLabel: "View all doctors",
  bookMessage: (name, specialty) =>
    `Hi MrDocly 👋 Let's book my appointment with ${name} (${specialty})!`,
  assurance: {
    text: "All doctors are verified and experienced professionals. Your health is in safe hands.",
    linkLabel: "Know more about verification",
    // The FAQ is where verification is actually explained, so the link goes
    // to the answer rather than to a page that does not exist yet.
    href: "#faq",
  },
  states: {
    loading: "Loading verified doctors…",
    emptyFiltered: "No verified doctors in this specialty yet.",
    empty: "Doctor profiles are being verified right now — check back shortly.",
    error: "We couldn't load doctor profiles just now.",
    errorAction: "Try again",
    // The page must still convert while the product API is down: the
    // WhatsApp flow does not depend on this section rendering.
    errorFallback: "You can still book on WhatsApp — we'll match you with the right doctor.",
  },
};

/** Copy for the full directory at /doctors — see pages/DoctorsDirectory.jsx. */
export const doctorsDirectory = {
  back: "Back to home",
  heading: "Every doctor on",
  headingAccent: "MrDocly",
  lede: "Browse the full list of verified doctors, then book any of them the same way — one WhatsApp message, no app and no account.",
  assurance: "Every profile below is verified by our team",
  searchLabel: "Search doctors",
  // Short enough not to clip in the 22rem field the toolbar gives it.
  searchPlaceholder: "Search name, specialty or city",
  allSpecialties: "All specialties",
  counting: "Loading verified doctors…",
  // Three different sentences because three different things are true: an
  // unfiltered single page, a filtered list, and a page of a longer list —
  // "6 of 40" would be a lie when 12 of them are on screen.
  count: (shown, total, range) => {
    const noun = `doctor${shown === 1 ? "" : "s"}`;
    if (range?.paged) return `Showing ${range.from}–${range.to} of ${shown} ${noun}`;
    if (shown === total) return `${total} verified doctor${total === 1 ? "" : "s"}`;
    return `${shown} of ${total} doctors`;
  },
  states: {
    emptyFiltered: "No doctors match that search",
    empty: "No verified doctors yet",
    emptyHint: "Message us on WhatsApp and we'll match you with the right specialist.",
    clear: "Clear filters",
    ask: "Ask on WhatsApp",
    askMessage: "Hi MrDocly, I'm looking for a doctor.",
    error: "We couldn't load the doctor list just now",
    errorFallback: "You can still book on WhatsApp — we'll match you with the right doctor.",
    errorAction: "Try again",
  },
};

/** Copy for a single doctor's profile at /doctors/:id — see pages/DoctorProfile.jsx. */
export const doctorProfile = {
  back: "All doctors",
  verified: "Verified by MrDocly",
  bookLabel: "Book on WhatsApp",
  // Same sentence the card's button sends, so the bot routes an arrival from
  // either surface identically.
  bookMessage: (name, specialty) =>
    `Hi MrDocly 👋 Let's book my appointment with ${name} (${specialty})!`,
  bookHint: "No app, no account — the chat opens with your details filled in.",
  feeLabel: "Consultation fee",
  experience: (years) =>
    years > 0 ? `${years}+ years of experience` : "Newly verified on MrDocly",
  noReviews: "No reviews yet",
  labels: {
    nextSlot: "Next available",
  },
  // The three promises that make tapping the button feel safe. Each one is
  // something the product actually does, not a slogan: admin verification,
  // instant confirmation, and the 30-minute WhatsApp reminder.
  assurances: {
    verified: "Credentials checked by our team before this profile went live",
    instant: "Slot confirmed in the chat, not hours later by phone",
    reminders: "Reminder on WhatsApp before your appointment",
  },
  stepsHeading: "What happens after you tap",
  // Four of the six steps the homepage explains. The two this visitor has
  // already done — starting a chat and being matched to a specialty — are
  // dropped, because they chose this doctor themselves.
  steps: [
    { title: "The chat opens", body: "With your chosen doctor already filled in." },
    { title: "Pick a slot", body: "See real availability and choose a day and time." },
    { title: "Confirm and pay", body: "Confirm the appointment and pay in the same chat." },
    { title: "Get reminded", body: "Confirmation straight away, then a reminder before you go." },
  ],
  relatedHeading: (specialty) => `More ${specialty} doctors`,
  // Shown when the rail had to reach outside this specialty to fill itself.
  relatedFallbackHeading: "Other verified doctors",
  states: {
    // Distinct from "error": the list loaded fine and this id simply was not
    // in it — an unverified, deactivated or mistyped doctor. Telling someone
    // to "try again" would be advice that cannot work.
    notFound: "We couldn't find that doctor",
    notFoundHint:
      "The profile may have been removed, or the link may be out of date. Browse the full list instead.",
    notFoundAction: "See all doctors",
    error: "We couldn't load this profile just now",
    errorFallback: "You can still book on WhatsApp — we'll match you with the right doctor.",
    errorAction: "Try again",
    ask: "Ask on WhatsApp",
    askMessage: "Hi MrDocly, I'm looking for a doctor.",
  },
};

/** Copy for /contact — see pages/ContactPage.jsx. */
export const contactPage = {
  // Just "Back": this page is reached from links on every other page, so
  // naming a destination would be wrong more often than right.
  back: "Back",
  title: "Support and contact",
  lede: "One place for doctors already using MrDocly and clinics thinking about it. A real person answers — there is no ticket queue to get lost in.",
  channels: {
    whatsapp: {
      title: "Message us on WhatsApp",
      body: "Fastest for anything urgent — a booking that did not arrive, a payout question, a patient who cannot reach you.",
      action: "Open WhatsApp",
      message: "Hi MrDocly, I need some help.",
    },
    email: {
      title: "Email us",
      body: "Better for anything with detail: account changes, verification documents, billing, or a demo for your clinic.",
      subject: "MrDocly enquiry",
    },
  },
  // Rendered while the channels load and if the request fails. Says what is
  // happening without inventing an address to fill the space.
  loading: "Loading contact details…",
  hours: {
    title: "When we reply",
    body: "Monday to Saturday, 9am to 7pm IST. Messages outside those hours are answered the next working morning.",
  },
  patients: {
    title: "Are you a patient?",
    body: "You do not need an account or this page — book any verified doctor straight from WhatsApp.",
    action: "Browse doctors",
  },
};

export const audiencePanels = {
  patients: {
    label: "For Patients",
    heading: "Everything happens in WhatsApp.",
    items: [
      "No app to download",
      "No registration",
      "Find the right doctor",
      "See available slots",
      "Know consultation fee",
      "Book in a few messages",
      "Get confirmation instantly",
      "Receive reminders",
    ],
    cta: { label: "Book on WhatsApp" },
    // The same booking as the hero demo, cut to the six lines that fit a
    // thumbnail phone. Decorative: the checklist beside it carries the
    // meaning, so this only has to look like the real thread.
    thread: [
      { from: "user", text: "Hi" },
      { from: "bot", text: "Choose your language, then your city." },
      { from: "user", text: "English · Nadiad" },
      { from: "bot", text: "Dr. Chetan J Shah, General Surgeon · ₹600" },
      { from: "user", text: "Tuesday 5:15 PM" },
      { from: "bot", text: "Confirmed. Token #5." },
    ],
  },
  doctors: {
    label: "For Doctors & Clinics",
    heading: "Manage your clinic with ease.",
    items: [
      "Set working days & hours",
      "Manage availability",
      "Set consultation fee",
      "View all bookings",
      "Patient details & history",
      "Manage appointments",
      "Track earnings",
      "Everything in one dashboard",
    ],
    // Routes to the doctor landing page rather than straight into the app's
    // sign-up: a doctor reading a two-line summary on a patient page has not
    // been sold yet, and /doctor is the page that does the selling.
    cta: { label: "For Doctors", to: "/doctor" },
  },
};

/**
 * Six messages — the booking flow as six numbered steps, each carrying the
 * WhatsApp message that actually moves it forward.
 *
 * Transcribed from the supplied design reference
 * (`MrDocly_Six_Message_Booking_Assets/source/six-message-section-reference.webp`),
 * which is the source of truth for this section's copy, order and message
 * wording — not a sequence re-derived here.
 *
 * `icon` points at the pack's own SVGs, copied verbatim into
 * `public/images/six-messages/`. They are complete plates — the pale mint
 * disc is part of the file — so the renderer draws them as images and adds no
 * circle of its own.
 *
 * Message `body` is an array of segments rather than a string so the one
 * bolded run the design calls for (the doctor's name in step 3) lives in the
 * content, not in the component. A plain string is a segment; `{ strong }`
 * is a bolded one. The pack ships these bubbles as SVGs with the text baked
 * into `<text>` nodes, which its own README tells you not to use — "keep all
 * important text as HTML for SEO, accessibility and responsive behaviour" —
 * so the copy is here and the bubble chrome is CSS carrying the SVGs' exact
 * fills.
 *
 * `tone` picks the bubble treatment:
 *   sent      — the patient's own message: mint fill, delivered ticks
 *   received  — MrDocly's reply: cool grey fill, no ticks
 *   confirmed — the booking receipt: mint fill with a filled check badge
 */
export const sixMessages = {
  kicker: "How it works",
  heading: { lead: "Six messages.", rest: "That’s the whole", accent: "booking." },
  lede: "Chat on WhatsApp. We’ll take care of the rest.",
  proof: ["No app", "No forms", "Just results"],
  steps: [
    {
      icon: "/images/six-messages/whatsapp.svg",
      title: "You message",
      caption: "You tell us what you need",
      message: {
        tone: "sent",
        body: ["Hi, I need to see a dermatologist tomorrow."],
        time: "10:30 AM",
      },
    },
    {
      icon: "/images/six-messages/assistant.svg",
      title: "MrDocly understands",
      caption: "Our AI assistant gets it",
      message: {
        tone: "received",
        body: ["Sure! I’ll help you find the best dermatologist available."],
        time: "10:30 AM",
      },
    },
    {
      icon: "/images/six-messages/doctor.svg",
      title: "We find the right doctor",
      caption: "Matched to your need",
      message: {
        tone: "received",
        body: [
          "Here’s ",
          { strong: "Dr. Priya Shah" },
          ", Dermatologist with 8+ years experience.",
        ],
        time: "10:31 AM",
      },
    },
    {
      icon: "/images/six-messages/calendar.svg",
      title: "You choose a time slot",
      caption: "Pick a time that suits you",
      message: {
        tone: "received",
        body: ["Tomorrow, 6:30 PM works for you?"],
        time: "10:31 AM",
      },
    },
    {
      icon: "/images/six-messages/shield-check.svg",
      title: "We confirm & book",
      caption: "Instant confirmation",
      message: {
        tone: "confirmed",
        lead: "Appointment confirmed",
        body: ["Tomorrow, 6:30 PM with Dr. Priya Shah"],
        time: "10:32 AM",
      },
    },
    {
      icon: "/images/six-messages/bell.svg",
      title: "We remind you",
      caption: "We keep you on track",
      message: {
        tone: "received",
        body: ["Reminder: Your appointment is tomorrow at 6:30 PM"],
        time: "9:00 AM",
      },
    },
  ],
  security: {
    icon: "/images/six-messages/security-strip.svg",
    title: "Secure. Private. Always.",
    body: "Your conversations and personal data are 100% safe with us.",
    cta: "Book on WhatsApp",
  },
};

export const problem = {
  before: {
    label: "Before MrDocly",
    heading: "Booking a doctor is\nharder than it should be.",
    items: [
      "Missed WhatsApp enquiries",
      "Manual availability checks",
      "Phone calls and back & forth",
      "Manual appointment reminders",
      "Time consuming for staff & doctors",
    ],
  },
  after: {
    label: "With MrDocly",
    heading: "MrDocly automates\nthe booking journey.",
    items: [
      "Never miss a WhatsApp enquiry",
      "Availability checked instantly",
      "Booking confirmed in minutes",
      "Automated reminders on WhatsApp",
      "More time for patient care",
    ],
  },
};

export const appointmentBothSides = {
  kicker: "One appointment. Two experiences.",
  heading: "Same appointment, seen from both sides.",
  lede: "Patient books on WhatsApp. Doctor sees it instantly in the portal.",
  patientView: {
    label: "Patient on WhatsApp",
    doctor: "Dr. Chetan J Shah",
    specialty: "General Surgeon",
    day: "Tue, 11 Aug · 5:15 PM",
    field: "Token #5",
    detail: "₹600 Consultation · Paid",
    status: "Confirmed",
    // The tail of the real thread, so the receipt is visibly the thing that
    // came out of the chat beside it rather than a card invented separately.
    thread: [
      { from: "bot", text: "Tuesday 5:15 PM" },
      { from: "user", text: "Confirm Booking" },
      { from: "bot", text: "Pay ₹600 to confirm. Slot held 10 min." },
      { from: "user", text: "Paid ₹600" },
      { from: "bot", text: "Confirmed. Token #5." },
    ],
  },
  doctorView: {
    label: "Doctor on Portal",
    heading: "New Booking",
    fields: [
      { label: "Patient", value: "Riya Sharma" },
      { label: "Date", value: "11 Aug 2026" },
      { label: "Time", value: "5:15 PM" },
      { label: "Token", value: "#5" },
    ],
    amount: { label: "Amount", value: "₹600" },
    status: { label: "Status", value: "Confirmed" },
  },
};

export const languages = {
  kicker: "One experience. Three languages.",
  heading: "Same appointment experience in your preferred language.",
  // The middle card carries no icon in the design: the Gujarati script is
  // itself the visual, set larger and in brand green, so an icon beside it
  // would be competing with the thing it's meant to be showing off.
  cards: [
    { code: "hi", icon: "whatsapp", native: "हिंदी", english: "Hindi" },
    { code: "gu", icon: null, accent: true, native: "ગુજરાતી", english: "Gujarati" },
    { code: "en", icon: "Languages", native: "English", english: "English" },
  ],
};

export const coverage = {
  kicker: "Where we're live",
  heading: "Where we're live",
  lede: "Nadiad today. The rest of Gujarat is next.",
  live: {
    city: "Nadiad",
    badge: "Live Now",
    body: "We are live and serving patients in Nadiad.",
  },
  comingSoonTitle: "Coming soon to Gujarat",
  comingSoon: ["Ahmedabad", "Vadodara", "Gandhinagar", "Anand", "Surat"],
};

/**
 * Twelve questions, read column by column exactly as the design lays them
 * out: column one top-to-bottom, then column two, then column three.
 */
export const faq = {
  columns: [
    [
      {
        q: "How does MrDocly work for clinics?",
        a: "Patients message your clinic on WhatsApp. MrDocly collects what they need, checks your live availability and books the slot — you approve it from your phone or the dashboard.",
      },
      {
        q: "Can I manage multiple doctors?",
        a: "Yes. Add every doctor in your clinic, give each one their own working days, hours and consultation fee, and manage all of their bookings from one dashboard.",
      },
      {
        q: "How do patients book?",
        a: "They send one WhatsApp message. No app to download, no registration, no form — the whole booking takes about six messages.",
      },
      {
        q: "Is payment integration available?",
        a: "Yes. Patients can pay the consultation fee in the chat, and the slot is held until payment clears. Unpaid slots release themselves automatically.",
      },
    ],
    [
      {
        q: "Can I set my consultation fees?",
        a: "Yes. Each doctor sets their own consultation fee, and patients always see it before they pay — never after.",
      },
      {
        q: "Is there any setup cost?",
        a: "No setup cost. You need a WhatsApp Business number and your doctors verified by an admin, and you can start taking bookings.",
      },
      {
        q: "Can I block time slots?",
        a: "Yes. Block a slot, a day, or a whole stretch of leave, and those times stop being offered to patients immediately.",
      },
      {
        q: "Will patients get reminders?",
        a: "Yes. MrDocly sends a confirmation the moment a booking is made and a reminder on WhatsApp before the appointment.",
      },
    ],
    [
      {
        q: "What details do I get for each booking?",
        a: "Patient name, phone number, age, gender, the reason for the visit, the chosen doctor, the slot, the amount and the payment status.",
      },
      {
        q: "Can I export my bookings?",
        a: "Yes. Filter your appointments by date, doctor or status, and export the list for your own records or accounts.",
      },
      {
        q: "Is it secure and private?",
        a: "Yes. Conversations run over WhatsApp's own end-to-end encrypted channel, and patient details are only visible to the clinic they booked with.",
      },
      {
        q: "How do I get started?",
        a: "Message us on WhatsApp or register as a doctor. We verify your details, set up your availability, and your clinic is live.",
      },
    ],
  ],
};

export const finalCta = {
  heading: "Your next appointment could start\nwith one WhatsApp message.",
  lede: "Simpler for patients. Smarter for clinics.",
  primaryCta: {
    label: "Book on WhatsApp Now",
    message: "Hi MrDocly 👋 Let's book my appointment!",
  },
  secondaryCta: { label: "For Doctors & Clinics", to: "/doctor" },
};

export const footer = {
  copyright: "© MrDocly",
  links: [
    // Routes, not "#": these were dead anchors. "Data Security" is gone —
    // there is no such document, and a link promising one that never arrives
    // is worse than not offering it.
    { label: "Privacy Policy", to: "/privacy" },
    { label: "Terms of Service", to: "/terms" },
  ],
  madeWith: { before: "Made with", after: "for better healthcare" },
  doctorLogin: { label: "Doctor login", href: `${APP_URL}/login` },
};
