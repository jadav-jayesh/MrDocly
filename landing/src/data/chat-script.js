/**
 * The scripted WhatsApp conversation the hero phone plays back.
 *
 * This is the product's real booking flow, step for step, as it runs today:
 * language → city → the doctors actually free in that city → intent →
 * patient details → the doctor's next real slots → a confirmation summary →
 * a payment link on a ten-minute hold → the confirmed appointment and its
 * token number. Wording follows the live bot; only the assistant's name is
 * the public one (MrDocly).
 *
 * `steps` is cumulative — step N renders every message from step 0 to N — so
 * the thread grows the way a real one does instead of being swapped out
 * wholesale.
 *
 * Message shapes a bubble understands:
 *   text     — the body copy
 *   options  — reply buttons / list rows drawn under the body
 *   fields   — the details the booking form asks for
 *   summary  — {label, value} rows in the "please confirm" recap
 *   action   — the single primary button that closes a bubble
 *   card     — the doctor result card
 *   link     — a payment URL rendered as a link line
 *   note     — the small print under a link (the ten-minute hold)
 *   done     — marks the final confirmation
 */

export const steps = [
  {
    id: "open",
    messages: [
      { from: "user", text: "Hi", meta: "11:24 AM" },
      {
        from: "bot",
        text: "Welcome to MrDocly! 👋\nPlease choose your preferred language.",
        options: ["English", "हिंदी", "ગુજરાતી"],
        meta: "11:24 AM",
      },
    ],
  },
  {
    id: "language",
    messages: [
      { from: "user", text: "English", meta: "11:24 AM" },
      {
        from: "bot",
        text: "Which city are you in? We'll show doctors who are actually available right now in your city.",
        options: ["Nadiad", "Anand", "Ahmedabad"],
        meta: "11:24 AM",
      },
    ],
  },
  {
    id: "city",
    messages: [
      { from: "user", text: "Nadiad", meta: "11:25 AM" },
      {
        from: "bot",
        text: "Available doctors in Nadiad right now.",
        meta: "11:25 AM",
        card: {
          name: "Dr. Chetan J Shah",
          specialty: "General Surgeon",
          fee: "₹600 consultation",
          experience: "10 yrs experience",
        },
      },
      {
        from: "bot",
        text: "How can we help? Choose an option below.",
        options: ["Book Appointment", "Check Status", "Reschedule", "General Questions"],
        meta: "11:25 AM",
      },
    ],
  },
  {
    id: "details",
    messages: [
      { from: "user", text: "Book Appointment", meta: "11:25 AM" },
      {
        from: "bot",
        text: "Let's get you booked in. Please share a few details so we can find the right doctor for you.",
        fields: ["Full name", "Phone number", "Age", "Gender", "Symptoms or reason", "Location (optional)"],
        meta: "11:26 AM",
      },
      { from: "user", text: "Riya Sharma, 23, Female — headache", meta: "11:27 AM" },
    ],
  },
  {
    id: "slots",
    messages: [
      {
        from: "bot",
        text: "Available time slots. These are the doctor's real next-available slots.\nDr. Chetan J Shah — General Surgeon",
        options: ["Tuesday 5:15 PM", "Tuesday 5:45 PM", "Tuesday 6:00 PM"],
        meta: "11:27 AM",
      },
      { from: "user", text: "Tuesday 5:15 PM", meta: "11:28 AM" },
    ],
  },
  {
    id: "confirm",
    messages: [
      {
        from: "bot",
        text: "Please confirm",
        summary: [
          { label: "Name", value: "Riya Sharma" },
          { label: "Age", value: "23 · Female" },
          { label: "Reason", value: "Headache" },
          { label: "Doctor", value: "Dr. Chetan J Shah" },
          { label: "Time", value: "Tuesday 5:15 PM" },
        ],
        action: "Confirm Booking",
        meta: "11:28 AM",
      },
      { from: "user", text: "Confirm Booking", meta: "11:28 AM" },
    ],
  },
  {
    id: "pay",
    messages: [
      {
        from: "bot",
        text: "You're almost done! Please pay the consultation fee (₹600) to confirm your appointment with Dr. Chetan J Shah.",
        link: "pay.mrdocly.com/r7k2",
        note: "This slot is held for 10 minutes — if payment isn't completed by then, it'll be released.",
        meta: "11:28 AM",
      },
    ],
  },
  {
    id: "done",
    messages: [
      {
        from: "bot",
        done: true,
        text: "Your appointment with Dr. Chetan J Shah is confirmed for Tue, 11 Aug at 5:15 PM.\nYour token number is #5.",
        meta: "11:29 AM",
      },
    ],
  },
];
