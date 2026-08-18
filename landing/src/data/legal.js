/**
 * Legal page copy.
 *
 * ⚠️ TEMPLATE, NOT LEGAL ADVICE. Every `[SQUARE BRACKET]` below is a
 * placeholder that must be filled in with real details before this site goes
 * live, and the whole text should be reviewed by a lawyer who knows Indian
 * health-data and payments law. Shipping a policy that names no legal entity,
 * no address and no grievance officer is worse than shipping none: it makes a
 * public promise nobody can be held to, and India's DPDP Act 2023 requires a
 * named contact for exactly this.
 *
 * What is accurate here, because it is drawn from the product itself and not
 * invented: what data the booking flow actually collects (WhatsApp number,
 * name, age, gender, symptoms, location), who processes payments (PhonePe),
 * that doctors are verified before they appear, that patients hold no account
 * and no password, and that consultation notes are visible only to the
 * treating doctor and platform admins.
 */

export const legalMeta = {
  /** Bump when the text changes — a policy with no date can't be relied on. */
  lastUpdated: "17 August 2026",
  entity: "[COMPANY LEGAL NAME]",
  address: "[REGISTERED ADDRESS]",
  email: "[PRIVACY CONTACT EMAIL]",
  grievanceOfficer: "[GRIEVANCE OFFICER NAME]",
  jurisdiction: "[CITY], India",
};

export const privacyPolicy = {
  title: "Privacy Policy",
  intro:
    "MrDocly turns WhatsApp into a clinic's front desk. This policy explains exactly what we collect when you book through it, why we hold it, who can see it, and what you can ask us to do with it.",
  sections: [
    {
      heading: "Who we are",
      body: [
        `MrDocly is operated by ${legalMeta.entity}, ${legalMeta.address}. For any question about this policy, or to exercise a right described below, write to ${legalMeta.email}.`,
        "We are the data fiduciary for the booking data described here. Your doctor remains responsible for the clinical record they create about you.",
      ],
    },
    {
      heading: "What we collect",
      list: [
        "Your WhatsApp number — it is how the booking reaches you, and it is the only identifier the system needs. Patients have no account and no password.",
        "The details you type into the booking flow: name, age, gender, the reason for the visit, and the area you are in.",
        "Your appointment record: which doctor, which slot, its token number, and whether it was completed, rescheduled or cancelled.",
        "Payment status for the consultation fee. Card and UPI details are entered on PhonePe's own checkout and are never seen or stored by us.",
        "Any rating or review you send after a visit.",
        "Ordinary technical logs — IP address, timestamps and errors — kept to run the service securely.",
      ],
    },
    {
      heading: "What your doctor records",
      body: [
        "After a consultation your doctor may write clinical notes and a prescription in MrDocly. That record is visible to the treating doctor and to platform administrators who maintain the system. It is not shown to other doctors and is never used for advertising.",
      ],
    },
    {
      heading: "Why we hold it",
      list: [
        "To make and keep your appointment, and to send confirmations and reminders on WhatsApp.",
        "To collect the consultation fee and, when a visit is cancelled, to refund it.",
        "To let your doctor run their queue and keep a lawful clinical record.",
        "To keep an audit trail of who accessed or changed a record — a requirement of handling health data, not an optional extra.",
        "To answer you when you contact support.",
      ],
    },
    {
      heading: "Who we share it with",
      body: [
        "We do not sell your data and we do not share it for advertising.",
        "It reaches only: the doctor you book with; WhatsApp (Meta), which carries the messages; PhonePe, which processes the payment; and our hosting and infrastructure providers, who process it on our instructions. We also disclose data where the law compels us to.",
      ],
    },
    {
      heading: "How long we keep it",
      body: [
        "Appointment and payment records are kept for as long as we are required to hold them for tax, accounting and medical-record purposes. Clinical notes follow the retention period that applies to your doctor's practice. Technical logs are kept for a short operational period and then deleted.",
      ],
    },
    {
      heading: "Your rights",
      list: [
        "Ask what we hold about you, and get a copy.",
        "Ask us to correct anything inaccurate.",
        "Ask us to erase data we no longer have a lawful reason to keep.",
        "Withdraw consent for the booking service — after which we can no longer take bookings for you.",
        "Nominate someone to exercise these rights if you cannot.",
      ],
      body: [
        `Write to ${legalMeta.email}. If you are unhappy with the response, our grievance officer is ${legalMeta.grievanceOfficer}, reachable at the same address, and you may escalate to the Data Protection Board of India.`,
      ],
    },
    {
      heading: "Security",
      body: [
        "Passwords for doctor and admin accounts are hashed, never stored in readable form. Sessions can be revoked centrally, and every state-changing action on a patient record is written to an audit log. No system is perfectly secure, and we will tell you and the authorities about a breach affecting your data as the law requires.",
      ],
    },
    {
      heading: "Children",
      body: [
        "A parent or guardian may book on behalf of a child. In that case the details entered are the child's, and the adult booking is responsible for providing them.",
      ],
    },
    {
      heading: "Changes",
      body: [
        `We will update this page when the service changes and move the date at the top. Material changes will be announced on WhatsApp to the number that booked with us. This version is dated ${legalMeta.lastUpdated}.`,
      ],
    },
  ],
};

export const termsOfService = {
  title: "Terms of Service",
  intro:
    "These terms cover using MrDocly to book an appointment, and using the doctor panel to run a practice. By booking or signing in you accept them.",
  sections: [
    {
      heading: "What MrDocly is — and is not",
      body: [
        "MrDocly is a booking and practice-management service. We connect you to a doctor and handle the appointment, the reminders and the fee.",
        "We do not provide medical advice, diagnosis or treatment. Nothing on this site or in the WhatsApp conversation is a medical opinion. The doctor you book is solely responsible for the care they provide.",
      ],
      callout:
        "In a medical emergency do not use MrDocly. Call your local emergency number or go to the nearest hospital.",
    },
    {
      heading: "Booking an appointment",
      list: [
        "You must give accurate details. A booking made with someone else's number or an invented name may be cancelled.",
        "A slot is held only once the consultation fee is paid, where the doctor charges one. An unpaid hold is released automatically.",
        "Confirmations, reminders and cancellations are sent on WhatsApp to the number that booked.",
      ],
    },
    {
      heading: "Fees, payments and refunds",
      list: [
        "The consultation fee is set by the doctor and shown before you pay.",
        "Payments are processed by PhonePe. We never see your card or UPI credentials.",
        "If an appointment is cancelled, the fee is refunded to the original payment method. Banks typically take 5–7 working days to show it.",
        "A patient who does not attend a booked slot may not be refunded — that is the doctor's decision.",
      ],
    },
    {
      heading: "For doctors",
      list: [
        "You must be qualified and registered to practise, and your registration number is verified before your profile is visible to patients. Registering with details that are not yours ends the account.",
        "You are responsible for the care you give, for your clinical records, and for keeping your availability accurate.",
        "The platform charges a commission on collected fees, at the rate agreed with you and shown in your dashboard. Payouts of your net earnings are transferred to the account you verify with us.",
        "You must keep your login to yourself. Every action in the panel is recorded against the account that performed it.",
      ],
    },
    {
      heading: "Acceptable use",
      list: [
        "Do not use the service to harass anyone, to impersonate a doctor or a patient, or to book slots you do not intend to attend.",
        "Do not attempt to access records that are not yours, or to disrupt or reverse-engineer the service.",
      ],
    },
    {
      heading: "Availability",
      body: [
        "We aim to keep MrDocly running continuously but we do not guarantee it. Maintenance, an outage at WhatsApp or PhonePe, or a network failure can interrupt bookings. We are not liable for a missed appointment caused by such an interruption, though we will help you rebook.",
      ],
    },
    {
      heading: "Liability",
      body: [
        "To the extent the law allows, our liability for any claim connected with the service is limited to the fees you paid through it in the three months before the claim. We are not liable for the medical care itself, which is a matter between you and your doctor.",
      ],
    },
    {
      heading: "Ending your use",
      body: [
        "You may stop using MrDocly at any time; message us to have your data removed, subject to the retention periods in the Privacy Policy. We may suspend an account that breaks these terms, and will say why unless the law prevents it.",
      ],
    },
    {
      heading: "Governing law",
      body: [
        `These terms are governed by the laws of India, and the courts at ${legalMeta.jurisdiction} have exclusive jurisdiction. This version is dated ${legalMeta.lastUpdated}.`,
      ],
    },
  ],
};
