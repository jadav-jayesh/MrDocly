import "server-only";

// Static preset Q&A shown on the WhatsApp Flow's "General Questions" screen.
// Kept as plain data (not part of the Flow JSON) so wording can be edited
// without re-uploading/re-publishing the Flow.
export type FaqId = "specialists" | "timings" | "fees" | "location" | "reschedule_cancel";

export const FAQ_QUESTIONS: Record<"EN" | "HI" | "GU", { id: FaqId; title: string }[]> = {
  EN: [
    { id: "specialists", title: "Which doctors do you have?" },
    { id: "timings", title: "What are the clinic timings?" },
    { id: "fees", title: "How much is the consultation fee?" },
    { id: "location", title: "Where is the clinic located?" },
    { id: "reschedule_cancel", title: "How do I reschedule?" },
  ],
  HI: [
    { id: "specialists", title: "आपके पास कौन से डॉक्टर हैं?" },
    { id: "timings", title: "क्लिनिक का समय क्या है?" },
    { id: "fees", title: "परामर्श शुल्क कितना है?" },
    { id: "location", title: "क्लिनिक कहाँ स्थित है?" },
    { id: "reschedule_cancel", title: "पुनर्निर्धारण कैसे करें?" },
  ],
  GU: [
    { id: "specialists", title: "તમારી પાસે કયા ડોક્ટર છે?" },
    { id: "timings", title: "ક્લિનિકનો સમય શું છે?" },
    { id: "fees", title: "પરામર્શ ફી કેટલી છે?" },
    { id: "location", title: "ક્લિનિક ક્યાં આવેલું છે?" },
    { id: "reschedule_cancel", title: "પુનઃનિર્ધારણ કેવી રીતે કરવું?" },
  ],
};

// Real-time aggregates across the currently verified doctor roster — computed
// in the route handler (which already talks to prisma) and passed in here,
// so "which doctors / what's the fee / where's the clinic" answer with today's
// actual data instead of frozen boilerplate that drifts out of date as doctors
// are added/removed or change their fee.
export type GeneralFaqContext = {
  doctorCount: number;
  specialties: string[];
  feeMin: number;
  feeMax: number;
  cities: string[];
};

const GENERAL_ANSWERS: Record<"EN" | "HI" | "GU", Record<FaqId, (g: GeneralFaqContext) => string>> = {
  EN: {
    specialists: (g) =>
      g.doctorCount === 0
        ? "We don't have any doctors listed right now — please check back soon."
        : `We currently have ${g.doctorCount} verified doctor${g.doctorCount === 1 ? "" : "s"} across: ${g.specialties.join(", ")}. Use "Book Appointment" and describe your symptoms — we'll match you to the right specialist automatically.`,
    timings: () => "Each doctor sets their own weekly schedule. Open \"Book Appointment\" to see a doctor's real next-available time slots right now.",
    fees: (g) =>
      g.doctorCount === 0
        ? "We don't have any doctors listed right now — please check back soon."
        : g.feeMin === g.feeMax
          ? `Consultation fee is ₹${g.feeMin} right now.`
          : `Consultation fees currently range from ₹${g.feeMin} to ₹${g.feeMax} depending on the doctor. The exact fee for your chosen doctor is shown before any payment is requested.`,
    location: (g) =>
      g.cities.length === 0
        ? "We don't have any doctors listed right now — please check back soon."
        : `We currently have doctors in: ${g.cities.join(", ")}. Each doctor's exact clinic address is shown on their profile after you pick them while booking.`,
    reschedule_cancel: () => "Use the \"Reschedule\" option in this menu — we'll find your latest appointment automatically using this WhatsApp number.",
  },
  HI: {
    specialists: (g) =>
      g.doctorCount === 0
        ? "अभी हमारे पास कोई डॉक्टर सूचीबद्ध नहीं है — कृपया बाद में देखें।"
        : `अभी हमारे पास ${g.doctorCount} सत्यापित डॉक्टर हैं इन विशेषज्ञताओं में: ${g.specialties.join(", ")}। "अपॉइंटमेंट बुक करें" चुनें और अपने लक्षण बताएं — हम आपको सही विशेषज्ञ से मिलाएंगे।`,
    timings: () => "हर डॉक्टर का अपना साप्ताहिक समय होता है। \"अपॉइंटमेंट बुक करें\" खोलें और डॉक्टर के अभी उपलब्ध वास्तविक समय स्लॉट देखें।",
    fees: (g) =>
      g.doctorCount === 0
        ? "अभी हमारे पास कोई डॉक्टर सूचीबद्ध नहीं है — कृपया बाद में देखें।"
        : g.feeMin === g.feeMax
          ? `अभी परामर्श शुल्क ₹${g.feeMin} है।`
          : `अभी परामर्श शुल्क ₹${g.feeMin} से ₹${g.feeMax} तक है, डॉक्टर के अनुसार। आपके चुने डॉक्टर का सटीक शुल्क भुगतान मांगे जाने से पहले दिखाया जाएगा।`,
    location: (g) =>
      g.cities.length === 0
        ? "अभी हमारे पास कोई डॉक्टर सूचीबद्ध नहीं है — कृपया बाद में देखें।"
        : `अभी हमारे डॉक्टर यहाँ उपलब्ध हैं: ${g.cities.join(", ")}। बुकिंग के दौरान डॉक्टर चुनने के बाद उनके क्लिनिक का सटीक पता दिखाया जाता है।`,
    reschedule_cancel: () => "इस मेनू में \"पुनर्निर्धारण\" विकल्प का उपयोग करें — हम इस व्हाट्सएप नंबर से आपकी नवीनतम अपॉइंटमेंट अपने आप ढूंढ लेंगे।",
  },
  GU: {
    specialists: (g) =>
      g.doctorCount === 0
        ? "હાલમાં અમારી પાસે કોઈ ડોક્ટર સૂચિબદ્ધ નથી — કૃપા કરી પછી ફરી ચકાસો."
        : `હાલમાં અમારી પાસે ${g.doctorCount} ચકાસાયેલા ડોક્ટર છે આ વિશેષતાઓમાં: ${g.specialties.join(", ")}. "એપોઇન્ટમેન્ટ બુક કરો" પસંદ કરો અને તમારા લક્ષણો જણાવો — અમે તમને યોગ્ય નિષ્ણાત સાથે જોડીશું.`,
    timings: () => "દરેક ડોક્ટરનું પોતાનું સાપ્તાહિક શેડ્યૂલ હોય છે. \"એપોઇન્ટમેન્ટ બુક કરો\" ખોલો અને ડોક્ટરના હાલમાં ઉપલબ્ધ ખરેખરા સમય સ્લોટ જુઓ.",
    fees: (g) =>
      g.doctorCount === 0
        ? "હાલમાં અમારી પાસે કોઈ ડોક્ટર સૂચિબદ્ધ નથી — કૃપા કરી પછી ફરી ચકાસો."
        : g.feeMin === g.feeMax
          ? `હાલમાં પરામર્શ ફી ₹${g.feeMin} છે.`
          : `હાલમાં પરામર્શ ફી ₹${g.feeMin} થી ₹${g.feeMax} સુધી છે, ડોક્ટર પ્રમાણે. તમારા પસંદ કરેલા ડોક્ટરની ચોક્કસ ફી ચુકવણી માંગવામાં આવે તે પહેલાં બતાવવામાં આવશે.`,
    location: (g) =>
      g.cities.length === 0
        ? "હાલમાં અમારી પાસે કોઈ ડોક્ટર સૂચિબદ્ધ નથી — કૃપા કરી પછી ફરી ચકાસો."
        : `હાલમાં અમારા ડોક્ટર આ શહેરોમાં ઉપલબ્ધ છે: ${g.cities.join(", ")}. બુકિંગ દરમિયાન ડોક્ટર પસંદ કર્યા પછી તેમના ક્લિનિકનું ચોક્કસ સરનામું બતાવવામાં આવે છે.`,
    reschedule_cancel: () => "આ મેનૂમાં \"પુનઃનિર્ધારણ\" વિકલ્પનો ઉપયોગ કરો — અમે આ વોટ્સએપ નંબર પરથી તમારી નવીનતમ એપોઇન્ટમેન્ટ આપમેળે શોધી લઈશું.",
  },
};

// Personalized answers for a patient who arrived via a SPECIFIC doctor's
// deep link — "fees"/"timings"/"location" have a real per-doctor answer
// (unlike the generic "it varies by doctor" copy above), so give it directly
// instead of making them go look it up themselves.
const DOCTOR_SCOPED_ANSWERS: Partial<Record<FaqId, (lang: "EN" | "HI" | "GU", doctor: DoctorFaqContext) => string>> = {
  fees: (lang, doctor) =>
    ({
      EN: `${doctor.name}'s consultation fee is ₹${doctor.fee}.`,
      HI: `${doctor.name} की परामर्श शुल्क ₹${doctor.fee} है।`,
      GU: `${doctor.name} ની પરામર્શ ફી ₹${doctor.fee} છે.`,
    })[lang],
  timings: (lang, doctor) =>
    ({
      EN: `${doctor.name} is available on ${doctor.availableDays}. Open "Book Appointment" to see their real next-available time slots right now.`,
      HI: `${doctor.name} ${doctor.availableDays} पर उपलब्ध हैं। "अपॉइंटमेंट बुक करें" खोलें और अभी के वास्तविक उपलब्ध समय देखें।`,
      GU: `${doctor.name} ${doctor.availableDays} પર ઉપલબ્ધ છે. "એપોઇન્ટમેન્ટ બુક કરો" ખોલો અને હાલમાં ઉપલબ્ધ ખરેખરા સમય જુઓ.`,
    })[lang],
  location: (lang, doctor) =>
    ({
      EN: `${doctor.name}'s clinic is at ${doctor.clinic}, ${doctor.city}.`,
      HI: `${doctor.name} का क्लिनिक ${doctor.clinic}, ${doctor.city} में है।`,
      GU: `${doctor.name} નું ક્લિનિક ${doctor.clinic}, ${doctor.city} માં છે.`,
    })[lang],
};

export type DoctorFaqContext = { name: string; fee: number; availableDays: string; clinic: string; city: string };

export function getFaqAnswer(
  language: "EN" | "HI" | "GU",
  faqId: string,
  general: GeneralFaqContext,
  doctor?: DoctorFaqContext
): string {
  const answers = GENERAL_ANSWERS[language];
  const generic = (answers[faqId as FaqId] ?? answers.specialists)(general);
  if (!doctor) return generic;

  const scoped = DOCTOR_SCOPED_ANSWERS[faqId as FaqId];
  return scoped ? scoped(language, doctor) : generic;
}
