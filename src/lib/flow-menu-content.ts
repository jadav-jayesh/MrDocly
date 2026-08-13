import "server-only";

// Translated strings for the WhatsApp Flow's Status/Reschedule/Cancel screens.
// Kept as plain server-side text builders (not part of the Flow JSON itself,
// same reasoning as faq-content.ts) since every one of these screens displays
// its whole message as a single ${data.summary_text} binding.
export type Lang = "EN" | "HI" | "GU";

const STATUS_LABELS: Record<Lang, Record<string, string>> = {
  EN: {
    requested: "Requested (awaiting doctor confirmation)",
    confirmed: "Confirmed",
    checked_in: "Checked in",
    in_consultation: "In consultation",
    cancelled: "Cancelled",
    completed: "Completed",
  },
  HI: {
    requested: "अनुरोधित (डॉक्टर की पुष्टि की प्रतीक्षा)",
    confirmed: "पुष्ट",
    checked_in: "चेक-इन हो गया",
    in_consultation: "परामर्श जारी है",
    cancelled: "रद्द",
    completed: "पूर्ण",
  },
  GU: {
    requested: "વિનંતી કરેલ (ડોક્ટરની પુષ્ટિની રાહ)",
    confirmed: "કન્ફર્મ",
    checked_in: "ચેક-ઇન થયું",
    in_consultation: "પરામર્શ ચાલુ છે",
    cancelled: "રદ",
    completed: "પૂર્ણ",
  },
};

export function statusLabel(lang: Lang, status: string): string {
  return STATUS_LABELS[lang][status] ?? status;
}

export function buildStatusSummary(
  lang: Lang,
  info:
    | { found: false; doctorName?: string }
    | {
        found: true;
        status: string;
        doctorName: string;
        specialty: string;
        preferredDate: string | null;
        preferredTime: string | null;
        tokenNumber?: number | null;
        queuePosition?: number;
        patientsAhead?: number;
      }
): string {
  if (!info.found) {
    // Arrived via a specific doctor's deep link — "not found" needs to say
    // WHICH doctor was checked, otherwise a patient who genuinely has an
    // appointment with a DIFFERENT doctor reads this as a bug ("I definitely
    // booked!") instead of realizing this is scoped to the doctor they
    // originally clicked through from.
    if (info.doctorName) {
      return {
        EN: `We couldn't find any appointment with ${info.doctorName} for this WhatsApp number. Choose "Book Appointment" from the menu to book one.`,
        HI: `इस व्हाट्सएप नंबर से ${info.doctorName} के साथ कोई अपॉइंटमेंट नहीं मिली। बुक करने के लिए मेनू से "अपॉइंटमेंट बुक करें" चुनें।`,
        GU: `આ વોટ્સએપ નંબરથી ${info.doctorName} સાથે કોઈ એપોઇન્ટમેન્ટ મળી નથી. બુક કરવા માટે મેનૂમાંથી "એપોઇન્ટમેન્ટ બુક કરો" પસંદ કરો.`,
      }[lang];
    }
    return {
      EN: "We couldn't find any appointment linked to this WhatsApp number yet. Choose \"Book Appointment\" from the menu to get started.",
      HI: "इस व्हाट्सएप नंबर से जुड़ी कोई अपॉइंटमेंट अभी नहीं मिली। शुरू करने के लिए मेनू से \"अपॉइंटमेंट बुक करें\" चुनें।",
      GU: "આ વોટ્સએપ નંબર સાથે જોડાયેલ કોઈ એપોઇન્ટમેન્ટ હજી મળી નથી. શરૂ કરવા માટે મેનૂમાંથી \"એપોઇન્ટમેન્ટ બુક કરો\" પસંદ કરો.",
    }[lang];
  }

  const when = info.preferredDate || info.preferredTime ? `${info.preferredDate ?? ""} ${info.preferredTime ?? ""}`.trim() : null;
  // Only meaningful once confirmed — a "requested"/payment-pending appointment
  // has no real token yet (it's assigned at confirmation time, see
  // confirmFlowBooking), and a cancelled one's token no longer matters.
  const tokenLine =
    info.tokenNumber != null && (info.status === "confirmed" || info.status === "checked_in" || info.status === "in_consultation")
      ? {
          EN: `\nToken number: #${info.tokenNumber}`,
          HI: `\nटोकन नंबर: #${info.tokenNumber}`,
          GU: `\nટોકન નંબર: #${info.tokenNumber}`,
        }[lang]
      : "";
  const queueLine =
    info.queuePosition && info.queuePosition > 0
      ? {
          EN: `\nQueue position: #${info.queuePosition} (${info.patientsAhead} patient(s) ahead of you).`,
          HI: `\nकतार में स्थान: #${info.queuePosition} (आपसे पहले ${info.patientsAhead} मरीज़ हैं)।`,
          GU: `\nકતારમાં સ્થાન: #${info.queuePosition} (તમારા પહેલા ${info.patientsAhead} દર્દી છે).`,
        }[lang]
      : "";

  const status = statusLabel(lang, info.status);
  return (
    {
      EN: `Status: ${status}\nDoctor: ${info.doctorName} (${info.specialty})${when ? `\nWhen: ${when}` : ""}`,
      HI: `स्थिति: ${status}\nडॉक्टर: ${info.doctorName} (${info.specialty})${when ? `\nसमय: ${when}` : ""}`,
      GU: `સ્થિતિ: ${status}\nડોક્ટર: ${info.doctorName} (${info.specialty})${when ? `\nસમય: ${when}` : ""}`,
    }[lang] + tokenLine + queueLine
  );
}

export function buildNotFoundSummary(lang: Lang, action: "reschedule" | "cancel", doctorName?: string): string {
  // Scoped to a specific doctor (arrived via that doctor's deep link) — say so,
  // so a patient with a real appointment with a DIFFERENT doctor doesn't read
  // this as a bug. Same reasoning as buildStatusSummary's doctorName branch.
  if (doctorName) {
    const scoped: Record<Lang, Record<"reschedule" | "cancel", string>> = {
      EN: {
        reschedule: `We couldn't find an active appointment with ${doctorName} for this WhatsApp number to reschedule.`,
        cancel: `We couldn't find an active appointment with ${doctorName} for this WhatsApp number to cancel.`,
      },
      HI: {
        reschedule: `इस व्हाट्सएप नंबर से ${doctorName} के साथ पुनर्निर्धारित करने हेतु कोई सक्रिय अपॉइंटमेंट नहीं मिली।`,
        cancel: `इस व्हाट्सएप नंबर से ${doctorName} के साथ रद्द करने हेतु कोई सक्रिय अपॉइंटमेंट नहीं मिली।`,
      },
      GU: {
        reschedule: `આ વોટ્સએપ નંબરથી ${doctorName} સાથે પુનઃનિર્ધારિત કરવા કોઈ સક્રિય એપોઇન્ટમેન્ટ મળી નથી.`,
        cancel: `આ વોટ્સએપ નંબરથી ${doctorName} સાથે રદ કરવા કોઈ સક્રિય એપોઇન્ટમેન્ટ મળી નથી.`,
      },
    };
    return scoped[lang][action];
  }

  const texts: Record<Lang, Record<"reschedule" | "cancel", string>> = {
    EN: {
      reschedule: "We couldn't find an active appointment for this WhatsApp number to reschedule.",
      cancel: "We couldn't find an active appointment for this WhatsApp number to cancel.",
    },
    HI: {
      reschedule: "इस व्हाट्सएप नंबर के लिए पुनर्निर्धारित करने हेतु कोई सक्रिय अपॉइंटमेंट नहीं मिली।",
      cancel: "इस व्हाट्सएप नंबर के लिए रद्द करने हेतु कोई सक्रिय अपॉइंटमेंट नहीं मिली।",
    },
    GU: {
      reschedule: "આ વોટ્સએપ નંબર માટે પુનઃનિર્ધારિત કરવા કોઈ સક્રિય એપોઇન્ટમેન્ટ મળી નથી.",
      cancel: "આ વોટ્સએપ નંબર માટે રદ કરવા કોઈ સક્રિય એપોઇન્ટમેન્ટ મળી નથી.",
    },
  };
  return texts[lang][action];
}

// A more specific version of buildNotFoundSummary for the one case that
// reads as a bug to a patient even though it isn't one: they booked, never
// completed the payment within the hold window, so the booking was
// auto-released — there genuinely is nothing left to reschedule/cancel, but
// a bare "not found" message doesn't explain why, so it looks broken. This
// tells them what actually happened and points them at the real fix (book
// again), instead of the dead-end generic message.
export function buildUnpaidExpiredSummary(lang: Lang, action: "reschedule" | "cancel"): string {
  const texts: Record<Lang, Record<"reschedule" | "cancel", string>> = {
    EN: {
      reschedule:
        "Your last booking wasn't confirmed because payment wasn't completed in time, so there's nothing to reschedule. Choose \"Book Appointment\" from the menu to book fresh.",
      cancel:
        "Your last booking wasn't confirmed because payment wasn't completed in time, so there's nothing to cancel — it was already released automatically.",
    },
    HI: {
      reschedule:
        "समय पर भुगतान पूरा न होने के कारण आपकी पिछली बुकिंग की पुष्टि नहीं हुई थी, इसलिए पुनर्निर्धारित करने के लिए कुछ नहीं है। नई बुकिंग के लिए मेनू से \"अपॉइंटमेंट बुक करें\" चुनें।",
      cancel:
        "समय पर भुगतान पूरा न होने के कारण आपकी पिछली बुकिंग की पुष्टि नहीं हुई थी, इसलिए रद्द करने के लिए कुछ नहीं है — यह पहले ही अपने आप रिलीज़ हो चुकी है।",
    },
    GU: {
      reschedule:
        "સમયસર ચુકવણી પૂર્ણ ન થવાને કારણે તમારી છેલ્લી બુકિંગ કન્ફર્મ થઈ ન હતી, તેથી પુનઃનિર્ધારિત કરવા માટે કંઈ નથી. નવી બુકિંગ માટે મેનૂમાંથી \"એપોઇન્ટમેન્ટ બુક કરો\" પસંદ કરો.",
      cancel:
        "સમયસર ચુકવણી પૂર્ણ ન થવાને કારણે તમારી છેલ્લી બુકિંગ કન્ફર્મ થઈ ન હતી, તેથી રદ કરવા માટે કંઈ નથી — તે પહેલેથી જ આપમેળે રિલીઝ થઈ ગઈ છે.",
    },
  };
  return texts[lang][action];
}

export function buildNoSlotsSummary(lang: Lang, doctorName: string): string {
  return {
    EN: `${doctorName} has no free upcoming slots right now. Please try again later.`,
    HI: `${doctorName} के पास अभी कोई खाली समय नहीं है। कृपया बाद में पुनः प्रयास करें।`,
    GU: `${doctorName} પાસે અત્યારે કોઈ ખાલી સમય નથી. કૃપા કરી પછીથી ફરી પ્રયાસ કરો.`,
  }[lang];
}

export function buildReschedulePrompt(lang: Lang, doctorName: string): string {
  return {
    EN: `Pick a new time with ${doctorName}.`,
    HI: `${doctorName} के साथ नया समय चुनें।`,
    GU: `${doctorName} સાથે નવો સમય પસંદ કરો.`,
  }[lang];
}

// Shown instead of buildReschedulePrompt specifically for a revived,
// previously-unpaid-and-expired booking — same slot-picker screen, but the
// wording sets the right expectation (a fresh payment link is coming next)
// instead of implying an already-real appointment is just moving.
export function buildRebookAfterExpirySummary(lang: Lang, doctorName: string): string {
  return {
    EN: `Your last booking with ${doctorName} wasn't confirmed because payment wasn't completed in time. Pick a new time below and we'll send a fresh payment link to confirm it.`,
    HI: `${doctorName} के साथ आपकी पिछली बुकिंग समय पर भुगतान न होने के कारण पुष्ट नहीं हुई थी। नीचे नया समय चुनें, हम पुष्टि के लिए एक नया भुगतान लिंक भेजेंगे।`,
    GU: `${doctorName} સાથે તમારી છેલ્લી બુકિંગ સમયસર ચુકવણી ન થવાને કારણે કન્ફર્મ થઈ ન હતી. નીચે નવો સમય પસંદ કરો, અમે કન્ફર્મ કરવા માટે નવી ચુકવણી લિંક મોકલીશું.`,
  }[lang];
}

export function buildRescheduleConfirmSummary(lang: Lang, doctorName: string, newLabel: string): string {
  return {
    EN: `Move your appointment with ${doctorName} to ${newLabel}?`,
    HI: `${doctorName} के साथ अपनी अपॉइंटमेंट ${newLabel} पर ले जाएं?`,
    GU: `${doctorName} સાથે તમારી એપોઇન્ટમેન્ટ ${newLabel} પર ખસેડવી છે?`,
  }[lang];
}

export function buildRescheduleNoneSummary(lang: Lang): string {
  return {
    EN: "No change was made.",
    HI: "कोई बदलाव नहीं किया गया।",
    GU: "કોઈ ફેરફાર કરવામાં આવ્યો નથી.",
  }[lang];
}
