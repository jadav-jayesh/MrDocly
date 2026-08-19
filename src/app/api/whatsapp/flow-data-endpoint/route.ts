import { NextResponse } from "next/server";
import path from "node:path";
import sharp from "sharp";
import { db } from "@/lib/db";
import { decryptFlowRequest, encryptFlowResponse } from "@/lib/whatsapp-flow-crypto";
import { getUpcomingSlots, formatSlotLabelForLang, formatSlotLabel, toDateKey } from "@/lib/slots";
import { matchSpecialtyFromSymptoms } from "@/lib/symptom-routing";
import { DAYS, DAY_LABELS } from "@/lib/validation/profile";
import { getFaqAnswer, type DoctorFaqContext, type GeneralFaqContext } from "@/lib/faq-content";
import {
  type Lang,
  buildStatusSummary,
  buildNotFoundSummary,
  buildNoSlotsSummary,
  buildReschedulePrompt,
  buildRescheduleConfirmSummary,
  buildRescheduleNoneSummary,
} from "@/lib/flow-menu-content";

/**
 * Phase 2 port (see /home/groovy/.claude/plans/deep-hugging-unicorn.md) —
 * ported from MediConnectAI's flow-data-endpoint/route.ts, adapted to
 * MrDocly's schema (Doctor.user.name not Doctor.name, `verificationStatus`
 * not `verified`, `consultationFee`/`yearsExperience`, single-session
 * `availability` not per-day session arrays) and trimmed: no payment hold
 * flow (PATIENT_INTAKE always books instantly), no DB-driven name/city
 * translation cache (English-only for dynamic content — the static Flow
 * copy in flow-menu-content.ts/faq-content.ts still supports HI/GU), no
 * doctor photo (MrDocly stores a remote photoUrl, not an embeddable
 * base64 data URI).
 */

function normalizeDoctorName(name: string): string {
  const withoutTitle = name.trim().replace(/^dr\.\s*|^dr\s+/i, "");
  return withoutTitle ? `Dr. ${withoutTitle}` : name.trim();
}

/**
 * WhatsApp identifies the patient by wa_id, which carries the country code
 * (e.g. 91XXXXXXXXXX). The Flow's phone field validates a 10-digit local
 * number, so prefilling the raw wa_id (12 digits) fails. Prefill the last 10
 * digits; the booking itself still stores the full wa_id (flow_token) for
 * messaging.
 */
function toLocalPhone(waId: string): string {
  const digits = (waId ?? "").replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

/** No-op passthrough — dynamic (DB-sourced) text isn't translated in this port; only the static Flow copy is. */
async function localize(text: string, _lang: Lang): Promise<string> {
  return text;
}
async function translateAllCached(texts: string[], _lang: Lang): Promise<Record<string, string>> {
  return Object.fromEntries(texts.map((t) => [t, t]));
}

function availableDaysFromJson(availability: string): string {
  try {
    const week = JSON.parse(availability) as Partial<Record<(typeof DAYS)[number], { enabled: boolean }>>;
    return DAYS.filter((d) => week[d]?.enabled)
      .map((d) => DAY_LABELS[d])
      .join(", ");
  } catch {
    return "";
  }
}

const PASSTHROUGH_KEYS = ["language", "patient_name", "patient_phone", "patient_age", "patient_gender", "symptoms", "patient_location"] as const;

function passthrough(data: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const key of PASSTHROUGH_KEYS) out[key] = data[key] ?? "";
  return out;
}

function doctorOption(d: { id: string; userName: string; specialty: string; fee: number; experienceYears: number }, names: Record<string, string>) {
  const name = normalizeDoctorName(d.userName);
  const title = names[name] ?? name;
  const specialty = names[d.specialty] ?? d.specialty;
  return {
    id: d.id,
    title,
    description: `${specialty} · ₹${d.fee} · ${d.experienceYears} yrs exp`,
  };
}

type DoctorRow = { id: string; specialty: string; consultationFee: number; yearsExperience: number; photoUrl: string | null; user: { name: string } };

function toOptionInput(d: DoctorRow) {
  return { id: d.id, userName: d.user.name, specialty: d.specialty, fee: d.consultationFee, experienceYears: d.yearsExperience };
}

/**
 * A WhatsApp Flow data-source item's `image` is a base64 JPEG/PNG (no data-uri
 * prefix), embedded inline in the endpoint response — Flows can't fetch a
 * remote URL. We read the doctor's own uploaded photo from Doctor.photoUrl
 * (served from /public), so this tracks whatever the doctor set. Downscaled
 * hard to a 72px square JPEG to keep the encrypted payload small. Any
 * miss (no photo, unreadable file, decode error) yields "" — the option then
 * just renders without a thumbnail rather than breaking the screen.
 */
const doctorImageCache = new Map<string, string>();
async function doctorImageBase64(photoUrl: string | null): Promise<string> {
  if (!photoUrl) return "";
  const cached = doctorImageCache.get(photoUrl);
  if (cached !== undefined) return cached;
  try {
    // photoUrl may carry a ?v= cache-buster for the browser/CDN; strip it
    // before resolving the on-disk file.
    const filePath = path.join(process.cwd(), "public", photoUrl.replace(/\?.*$/, ""));
    // density lets sharp rasterize SVG avatars crisply; flatten avoids a black
    // matte where the source has alpha; 96px JPEG keeps the thumbnail sharp yet
    // small in the encrypted Flow payload.
    const buf = await sharp(filePath, { density: 160 })
      .resize(96, 96, { fit: "cover" })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 72 })
      .toBuffer();
    const b64 = buf.toString("base64");
    doctorImageCache.set(photoUrl, b64);
    return b64;
  } catch {
    return "";
  }
}

async function buildDoctorOptions(doctors: DoctorRow[], lang: Lang) {
  const names =
    lang === "EN"
      ? {}
      : await translateAllCached(doctors.flatMap((d) => [normalizeDoctorName(d.user.name), d.specialty]), lang);
  return Promise.all(
    doctors.map(async (d) => ({
      ...doctorOption(toOptionInput(d), names),
      image: await doctorImageBase64(d.photoUrl),
    })),
  );
}

/**
 * The browse-path DOCTOR_SELECT payload. Every field the screen binds has to
 * be present on every route into it, so this stays in one place rather than
 * being retyped per branch — a missing key renders as an empty field rather
 * than an error, which is the kind of thing that ships.
 */
async function doctorSelectResponse({
  suf,
  lang,
  language,
  doctors,
  note,
}: {
  suf: string;
  lang: Lang;
  language: unknown;
  doctors: DoctorRow[];
  note: string;
}) {
  return {
    screen: `DOCTOR_SELECT_${suf}`,
    data: {
      language,
      patient_name: "",
      patient_phone: "",
      patient_age: "",
      symptoms: "",
      patient_location: "",
      patient_gender: "",
      preset_doctor_id: "",
      selection_context: "browse",
      doctors: await buildDoctorOptions(doctors, lang),
      doctor_select_note: note,
    },
  };
}

/** Verified doctors, narrowed by an extra where-clause, who have a real bookable slot right now. */
async function findAvailableDoctors(extraWhere: Record<string, unknown>, take: number) {
  const candidates = await db.doctor.findMany({
    where: { verificationStatus: "verified", ...extraWhere },
    orderBy: { rating: "desc" },
    take: 25,
    include: { user: true },
  });
  const checked = await Promise.all(
    candidates.map(async (d) => ({ doctor: d, available: (await getUpcomingSlots(d.id, { limit: 1 })).length > 0 }))
  );
  return checked
    .filter((c) => c.available)
    .map((c) => c.doctor)
    .slice(0, take);
}

/**
 * Specialties a patient in `city` can actually book right now, with how many
 * doctors back each one.
 *
 * Built from what's bookable rather than from SPECIALTY_OPTIONS: a fixed
 * list would offer "Cardiology" in a city whose only cardiologist has no
 * open slot, and the tap would land on an empty doctor list with no way
 * forward. Same reasoning as findAvailableCities above.
 */
async function findAvailableSpecialties(city: string): Promise<{ specialty: string; count: number }[]> {
  const doctors = await db.doctor.findMany({
    where: { verificationStatus: "verified", ...(city ? { city } : {}) },
    select: { id: true, specialty: true },
  });

  const counts = new Map<string, number>();
  for (const d of doctors) {
    if ((await getUpcomingSlots(d.id, { limit: 1 })).length === 0) continue;
    counts.set(d.specialty, (counts.get(d.specialty) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([specialty, count]) => ({ specialty, count }))
    .sort((a, b) => b.count - a.count || a.specialty.localeCompare(b.specialty));
}

async function findAvailableCities(): Promise<string[]> {
  const doctors = await db.doctor.findMany({ where: { verificationStatus: "verified" }, select: { id: true, city: true } });
  const byCity = new Map<string, string[]>();
  for (const d of doctors) {
    const list = byCity.get(d.city);
    if (list) list.push(d.id);
    else byCity.set(d.city, [d.id]);
  }

  const available: string[] = [];
  for (const [city, doctorIds] of byCity) {
    for (const id of doctorIds) {
      if ((await getUpcomingSlots(id, { limit: 1 })).length > 0) {
        available.push(city);
        break;
      }
    }
  }
  return available;
}

const DOCTOR_SELECT_DEFAULT_NOTE: Record<Lang, string> = {
  EN: "Matched to what you told us.",
  HI: "आपके लक्षणों के अनुसार सुझाए गए डॉक्टर।",
  GU: "તમારા લક્ષણો પ્રમાણે સૂચવેલા ડોક્ટરો.",
};

function buildBroadenedSearchNote(lang: Lang): string {
  return {
    EN: "No doctors in that specialty have open slots right now — here are other available doctors.",
    HI: "उस विशेषज्ञता में अभी कोई डॉक्टर उपलब्ध नहीं है — यहाँ अन्य उपलब्ध डॉक्टर हैं।",
    GU: "તે વિશેષતામાં અત્યારે કોઈ ડોક્ટર ઉપલબ્ધ નથી — અહીં અન્ય ઉપલબ્ધ ડોક્ટરો છે.",
  }[lang];
}

function buildCityAvailableNote(lang: Lang, city: string): string {
  return {
    EN: `Doctors available in ${city} right now.`,
    HI: `${city} में अभी उपलब्ध डॉक्टर।`,
    GU: `${city} માં અત્યારે ઉપલબ્ધ ડોક્ટરો.`,
  }[lang];
}

/**
 * The "I don't know what kind of doctor I need" option, and the reason this
 * screen doesn't cost anyone a decision they can't make. It's listed first
 * and it's the sentinel the SPECIALTY_SELECT handler reads as "no filter" —
 * a real specialty string would collide with a genuine one.
 */
const ANY_SPECIALTY = "ANY";

const ANY_SPECIALTY_LABEL: Record<Lang, { title: string; description: string }> = {
  EN: { title: "Any / Not sure", description: "Show me every available doctor" },
  HI: { title: "कोई भी / पता नहीं", description: "सभी उपलब्ध डॉक्टर दिखाएँ" },
  GU: { title: "કોઈપણ / ખબર નથી", description: "બધા ઉપલબ્ધ ડોક્ટરો બતાવો" },
};

function buildSpecialtyCountLabel(lang: Lang, count: number): string {
  return {
    EN: count === 1 ? "1 doctor available" : `${count} doctors available`,
    HI: count === 1 ? "1 डॉक्टर उपलब्ध" : `${count} डॉक्टर उपलब्ध`,
    GU: count === 1 ? "1 ડોક્ટર ઉપલબ્ધ" : `${count} ડોક્ટરો ઉપલબ્ધ`,
  }[lang];
}

function buildSpecialtySelectNote(lang: Lang, city: string): string {
  return {
    EN: `What kind of doctor do you need in ${city}?`,
    HI: `${city} में आपको किस तरह के डॉक्टर की ज़रूरत है?`,
    GU: `${city} માં તમને કયા પ્રકારના ડોક્ટરની જરૂર છે?`,
  }[lang];
}

function buildSpecialtyAvailableNote(lang: Lang, specialty: string, city: string): string {
  return {
    EN: `${specialty} doctors available in ${city} right now.`,
    HI: `${city} में अभी उपलब्ध ${specialty} डॉक्टर।`,
    GU: `${city} માં અત્યારે ઉપલબ્ધ ${specialty} ડોક્ટરો.`,
  }[lang];
}

const DATE_PICKER_DAYS_AHEAD = 14;

function dateRangeForPicker(daysAhead: number = DATE_PICKER_DAYS_AHEAD): { minDate: string; maxDate: string } {
  const now = new Date();
  const max = new Date(now);
  max.setDate(max.getDate() + daysAhead);
  return { minDate: toDateKey(now), maxDate: toDateKey(max) };
}

const DATE_SELECT_DEFAULT_NOTE: Record<Lang, string> = {
  EN: "Pick a date to see this doctor's open times.",
  HI: "इस डॉक्टर के उपलब्ध समय देखने के लिए एक तारीख चुनें।",
  GU: "આ ડોક્ટરના ઉપલબ્ધ સમય જોવા માટે એક તારીખ પસંદ કરો.",
};

const DATE_SELECT_NO_SLOTS_NOTE: Record<Lang, string> = {
  EN: "No slots available on that date — please pick another date.",
  HI: "उस तारीख पर कोई समय उपलब्ध नहीं है — कृपया कोई दूसरी तारीख चुनें।",
  GU: "તે તારીખે કોઈ સમય ઉપલબ્ધ નથી — કૃપા કરીને બીજી તારીખ પસંદ કરો.",
};

/** "PATIENT_INTAKE_HI" -> "HI" */
function languageSuffix(screen: string) {
  return screen.slice(screen.lastIndexOf("_") + 1);
}

function suffixForLanguageName(language: string): "EN" | "HI" | "GU" {
  if (language === "Hindi") return "HI";
  if (language === "Gujarati") return "GU";
  return "EN";
}

/**
 * Finds the WhatsApp sender's most relevant appointment for the Status/
 * Reschedule menu screens. `activeOnly` excludes cancelled/completed
 * appointments.
 */
async function findLatestAppointment(
  patientPhone: string,
  opts: { activeOnly?: boolean; patientName?: string; doctorId?: string } = {}
) {
  if (!patientPhone) return null;
  const candidates = await db.appointment.findMany({
    where: { patientPhone, ...(opts.doctorId ? { doctorId: opts.doctorId } : {}) },
    orderBy: { createdAt: "desc" },
    include: { doctor: { include: { user: true } } },
  });
  const pool = opts.activeOnly ? candidates.filter((a) => a.status !== "cancelled" && a.status !== "completed") : candidates;

  // A phone number isn't always one person — match the typed name too
  // (case-insensitive in JS; SQLite's Prisma connector has no `mode:
  // "insensitive"`). If a name WAS given but doesn't match anything in the
  // pool, that must return "not found" — never silently fall back to
  // whichever OTHER unrelated appointment happens to be most recent.
  const name = opts.patientName?.trim().toLowerCase();
  if (name) {
    return pool.find((a) => a.patientName.trim().toLowerCase() === name) ?? null;
  }
  return pool[0] ?? null;
}

async function computeStatusSummary(lang: Lang, patientPhone: string, patientName?: string, scopedDoctor?: { id: string; name: string }) {
  const appointment = await findLatestAppointment(patientPhone, { patientName, doctorId: scopedDoctor?.id });
  if (!appointment) {
    return buildStatusSummary(lang, { found: false, doctorName: scopedDoctor?.name ? await localize(scopedDoctor.name, lang) : undefined });
  }

  let queuePosition: number | undefined;
  let patientsAhead: number | undefined;
  if (appointment.status === "confirmed") {
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);
    const waiting = await db.appointment.findMany({
      where: { doctorId: appointment.doctorId, status: "confirmed", scheduledFor: { gte: dayStart, lt: dayEnd } },
      orderBy: { scheduledFor: "asc" },
    });
    const position = waiting.findIndex((a) => a.id === appointment.id) + 1;
    if (position > 0) {
      queuePosition = position;
      patientsAhead = position - 1;
    }
  }

  const [doctorName, specialty] =
    lang === "EN"
      ? [normalizeDoctorName(appointment.doctor.user.name), appointment.doctor.specialty]
      : await Promise.all([localize(normalizeDoctorName(appointment.doctor.user.name), lang), localize(appointment.doctor.specialty, lang)]);

  return buildStatusSummary(lang, {
    found: true,
    status: appointment.status,
    doctorName,
    specialty,
    preferredDate: formatSlotLabel(appointment.scheduledFor),
    preferredTime: null,
    tokenNumber: appointment.tokenNumber,
    queuePosition,
    patientsAhead,
  });
}

/**
 * WhatsApp Flow Data Endpoint for the "MrDocly Patient Intake" flow — the
 * patient's primary interface for booking, checking status, rescheduling,
 * and general FAQs. Every request/response here is encrypted per Meta's
 * Flow encryption scheme (see whatsapp-flow-crypto.ts).
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body?.encrypted_flow_data || !body?.encrypted_aes_key || !body?.initial_vector) {
    return NextResponse.json({ error: "Malformed request" }, { status: 421 });
  }

  let decrypted;
  try {
    decrypted = decryptFlowRequest(body);
  } catch (err) {
    console.error("Failed to decrypt WhatsApp Flow request:", err);
    return NextResponse.json({ error: "Decryption failed" }, { status: 421 });
  }

  const { request: flowRequest, aesKey, iv } = decrypted;
  const responseData = await handleAction(flowRequest);
  const encrypted = encryptFlowResponse(responseData, aesKey, iv);

  return new NextResponse(encrypted, { status: 200, headers: { "Content-Type": "text/plain" } });
}

async function handleAction(flowRequest: ReturnType<typeof decryptFlowRequest>["request"]) {
  const { action, screen, data, flow_token } = flowRequest;

  if (action === "ping") {
    return { data: { status: "active" } };
  }
  if (action === "INIT" || action === "BACK") {
    return { screen: "LANGUAGE_SELECT", data: {} };
  }

  if (action !== "data_exchange" || !screen || !data) {
    return { data: { acknowledged: true } };
  }

  if (screen === "LANGUAGE_SELECT" && typeof data.appointment_id === "string" && data.appointment_id) {
    // One-tap "Reschedule" fast path from a cancellation notice.
    const suf = suffixForLanguageName(typeof data.language === "string" ? data.language : "English");
    const lang = suf as Lang;
    const appointment = await db.appointment.findUnique({ where: { id: data.appointment_id }, include: { doctor: { include: { user: true } } } });

    if (!appointment) {
      return {
        screen: `RESCHEDULE_SLOT_${suf}`,
        data: { language: data.language, appointment_id: "NONE", summary_text: buildRescheduleNoneSummary(lang), slots: [{ id: "NONE", title: "—" }] },
      };
    }

    const slots = await getUpcomingSlots(appointment.doctorId, { limit: 3 });
    const doctorName = await localize(normalizeDoctorName(appointment.doctor.user.name), lang);
    if (slots.length === 0) {
      return {
        screen: `RESCHEDULE_SLOT_${suf}`,
        data: { language: data.language, appointment_id: "NONE", summary_text: buildNoSlotsSummary(lang, doctorName), slots: [{ id: "NONE", title: "—" }] },
      };
    }

    return {
      screen: `RESCHEDULE_SLOT_${suf}`,
      data: {
        language: data.language,
        appointment_id: appointment.id,
        summary_text: buildReschedulePrompt(lang, doctorName),
        slots: slots.map((s) => ({ id: s.startIso, title: formatSlotLabelForLang(new Date(s.startIso), lang) })),
      },
    };
  }

  if (screen === "LANGUAGE_SELECT") {
    const suf = suffixForLanguageName(typeof data.language === "string" ? data.language : "English");
    const lang = suf as Lang;
    const presetDoctorId = typeof data.preset_doctor_id === "string" ? data.preset_doctor_id : "";

    if (presetDoctorId) {
      return { screen: `MAIN_MENU_${suf}`, data: { language: data.language, preset_doctor_id: presetDoctorId } };
    }

    const cities = await findAvailableCities();
    const cityNames = lang === "EN" ? {} : await translateAllCached(cities, lang);
    return {
      screen: `CITY_SELECT_${suf}`,
      data: {
        language: data.language,
        preset_doctor_id: "",
        cities: cities.map((c) => ({ id: c, title: cityNames[c] ?? c })),
      },
    };
  }

  if (screen.startsWith("CITY_SELECT_")) {
    const suf = languageSuffix(screen);
    const lang = suf as Lang;
    const city = typeof data.city_choice === "string" ? data.city_choice : "";

    // Which kind of doctor comes before which doctor. A patient who already
    // knows they need a dentist was previously made to read a rating-ordered
    // mix of every specialty in the city and work it out from the subtitle
    // line; the only specialty filter that existed ran off free-text
    // symptoms, on a screen that comes later and that most patients never
    // reach (browsing sets preset_doctor_id, which skips it).
    const specialties = await findAvailableSpecialties(city);

    // One specialty — or none, which findAvailableDoctors will report in its
    // own words — makes the question a formality. Skip straight to the
    // doctors rather than charge a tap for a list of one.
    if (specialties.length > 1) {
      const specialtyNames =
        lang === "EN" ? {} : await translateAllCached(specialties.map((s) => s.specialty), lang);
      return {
        screen: `SPECIALTY_SELECT_${suf}`,
        data: {
          language: data.language,
          city,
          specialty_select_note: buildSpecialtySelectNote(lang, await localize(city, lang)),
          specialties: [
            { id: ANY_SPECIALTY, ...ANY_SPECIALTY_LABEL[lang] },
            ...specialties.map((s) => ({
              id: s.specialty,
              title: specialtyNames[s.specialty] ?? s.specialty,
              description: buildSpecialtyCountLabel(lang, s.count),
            })),
          ],
        },
      };
    }

    return doctorSelectResponse({
      suf,
      lang,
      language: data.language,
      doctors: await findAvailableDoctors(city ? { city } : {}, 10),
      note: buildCityAvailableNote(lang, await localize(city, lang)),
    });
  }

  if (screen.startsWith("SPECIALTY_SELECT_")) {
    const suf = languageSuffix(screen);
    const lang = suf as Lang;
    const city = typeof data.city === "string" ? data.city : "";
    const choice = typeof data.specialty_choice === "string" ? data.specialty_choice : ANY_SPECIALTY;
    const specialty = choice === ANY_SPECIALTY ? "" : choice;

    // City survives the specialty filter here — it did not on the symptom
    // path, which is how a patient who picked Ahmedabad could be offered a
    // doctor in Mumbai.
    const doctors = await findAvailableDoctors(
      { ...(city ? { city } : {}), ...(specialty ? { specialty } : {}) },
      10,
    );

    // Between listing the specialty and tapping it, its last open slot can
    // go. Falling back to the city rather than to an empty screen keeps the
    // one thing the patient came for — a bookable appointment — reachable.
    if (doctors.length === 0 && specialty) {
      return doctorSelectResponse({
        suf,
        lang,
        language: data.language,
        doctors: await findAvailableDoctors(city ? { city } : {}, 10),
        note: buildBroadenedSearchNote(lang),
      });
    }

    return doctorSelectResponse({
      suf,
      lang,
      language: data.language,
      doctors,
      note: specialty
        ? buildSpecialtyAvailableNote(lang, await localize(specialty, lang), await localize(city, lang))
        : buildCityAvailableNote(lang, await localize(city, lang)),
    });
  }

  if (screen.startsWith("PATIENT_INTAKE_")) {
    const suf = languageSuffix(screen);
    const lang = suf as Lang;

    const presetDoctorId = typeof data.preset_doctor_id === "string" ? data.preset_doctor_id : "";
    // Where to look when the preset doctor turns out to have no slots. The
    // patient has already committed to a place by choosing this doctor, so
    // the replacements offered below stay in that doctor's city — the
    // symptom-matched query used to ignore location entirely and could
    // answer "no slots in Ahmedabad" with a doctor in Mumbai.
    let fallbackCity = "";
    if (presetDoctorId) {
      // Verified-only, same as findAvailableDoctors: preset_doctor_id
      // originates from patient-editable text (a booking QR's `[ref:]` tag),
      // so it is not trusted to name a bookable doctor just because it
      // resolves to a row.
      const presetDoctor = await db.doctor.findFirst({
        where: { id: presetDoctorId, verificationStatus: "verified" },
        include: { user: true },
      });
      if (presetDoctor) {
        fallbackCity = presetDoctor.city;
        const presetSlots = await getUpcomingSlots(presetDoctor.id, { limit: 1 });
        if (presetSlots.length > 0) {
          const [displayName, displaySpecialty] =
            lang === "EN"
              ? [normalizeDoctorName(presetDoctor.user.name), presetDoctor.specialty]
              : await Promise.all([localize(normalizeDoctorName(presetDoctor.user.name), lang), localize(presetDoctor.specialty, lang)]);
          const { minDate, maxDate } = dateRangeForPicker();
          return {
            screen: `DATE_SELECT_${suf}`,
            data: {
              ...passthrough(data),
              doctor_choice: presetDoctor.id,
              doctor_display: `${displayName} — ${displaySpecialty}`,
              date_note: DATE_SELECT_DEFAULT_NOTE[lang],
              min_date: minDate,
              max_date: maxDate,
            },
          };
        }
        // No slots for the preset doctor — fall through to the generic symptom-matched path below.
      }
    }

    const symptoms = typeof data.symptoms === "string" ? data.symptoms : "";
    const specialty = await matchSpecialtyFromSymptoms(symptoms);

    const inCity = fallbackCity ? { city: fallbackCity } : {};

    let doctors = await findAvailableDoctors({ ...inCity, ...(specialty ? { specialty } : {}) }, 10);
    let note = DOCTOR_SELECT_DEFAULT_NOTE[lang];

    // Widen one step at a time, and only as far as it has to: drop the
    // specialty before dropping the city, since a patient will travel across
    // specialties far more readily than across cities.
    if (doctors.length === 0 && specialty) {
      doctors = await findAvailableDoctors(inCity, 10);
      note = buildBroadenedSearchNote(lang);
    }
    if (doctors.length === 0 && fallbackCity) {
      doctors = await findAvailableDoctors(specialty ? { specialty } : {}, 10);
      note = buildBroadenedSearchNote(lang);
    }
    if (doctors.length === 0) {
      doctors = await db.doctor.findMany({
        where: { verificationStatus: "verified", ...(specialty ? { specialty } : {}) },
        orderBy: { rating: "desc" },
        take: 5,
        include: { user: true },
      });
      note = DOCTOR_SELECT_DEFAULT_NOTE[lang];
    }

    return {
      screen: `DOCTOR_SELECT_${suf}`,
      data: {
        ...passthrough(data),
        doctors: await buildDoctorOptions(doctors, lang),
        doctor_select_note: note,
      },
    };
  }

  if (screen.startsWith("DOCTOR_SELECT_")) {
    const suf = languageSuffix(screen);
    const lang = suf as Lang;
    const doctorId = typeof data.doctor_choice === "string" ? data.doctor_choice : "";
    const doctor = await db.doctor.findUnique({ where: { id: doctorId }, include: { user: true } });
    if (!doctor) {
      return { data: { error_message: "That doctor is no longer available — please go back and pick another." } };
    }

    if (data.selection_context === "browse") {
      return {
        screen: `MAIN_MENU_${suf}`,
        data: { language: data.language, preset_doctor_id: doctor.id },
      };
    }

    let daysAheadForPicker = DATE_PICKER_DAYS_AHEAD;
    let anySlot = await getUpcomingSlots(doctor.id, { limit: 1 });
    if (anySlot.length === 0) {
      anySlot = await getUpcomingSlots(doctor.id, { daysAhead: 60, limit: 1 });
      if (anySlot.length > 0) daysAheadForPicker = 60;
    }

    const [displayName, displaySpecialty] =
      lang === "EN"
        ? [normalizeDoctorName(doctor.user.name), doctor.specialty]
        : await Promise.all([localize(normalizeDoctorName(doctor.user.name), lang), localize(doctor.specialty, lang)]);

    if (anySlot.length === 0) {
      return {
        screen: `SLOT_SELECT_${suf}`,
        data: {
          ...passthrough(data),
          doctor_choice: doctor.id,
          doctor_display: `${displayName} — ${displaySpecialty}`,
          slots: [{ id: "NONE", title: "No slots available right now" }],
        },
      };
    }

    const { minDate, maxDate } = dateRangeForPicker(daysAheadForPicker);
    return {
      screen: `DATE_SELECT_${suf}`,
      data: {
        ...passthrough(data),
        doctor_choice: doctor.id,
        doctor_display: `${displayName} — ${displaySpecialty}`,
        date_note: DATE_SELECT_DEFAULT_NOTE[lang],
        min_date: minDate,
        max_date: maxDate,
      },
    };
  }

  if (screen.startsWith("DATE_SELECT_")) {
    const suf = languageSuffix(screen);
    const lang = suf as Lang;
    const doctorId = typeof data.doctor_choice === "string" ? data.doctor_choice : "";
    const dateChoice = typeof data.date_choice === "string" ? data.date_choice : "";
    const minDate = typeof data.min_date === "string" && data.min_date ? data.min_date : dateRangeForPicker().minDate;
    const maxDate = typeof data.max_date === "string" && data.max_date ? data.max_date : dateRangeForPicker().maxDate;

    const slots = doctorId && dateChoice ? await getUpcomingSlots(doctorId, { forDate: dateChoice }) : [];

    if (slots.length === 0) {
      return {
        screen: `DATE_SELECT_${suf}`,
        data: {
          ...passthrough(data),
          doctor_choice: data.doctor_choice,
          doctor_display: data.doctor_display,
          date_note: DATE_SELECT_NO_SLOTS_NOTE[lang],
          min_date: minDate,
          max_date: maxDate,
        },
      };
    }

    return {
      screen: `SLOT_SELECT_${suf}`,
      data: {
        ...passthrough(data),
        doctor_choice: data.doctor_choice,
        doctor_display: data.doctor_display,
        slots: slots.map((s) => ({ id: s.startIso, title: formatSlotLabelForLang(new Date(s.startIso), lang) })),
      },
    };
  }

  if (screen.startsWith("SLOT_SELECT_")) {
    const suf = languageSuffix(screen);
    const lang = suf as Lang;
    const startIso = typeof data.slot_choice === "string" ? data.slot_choice : "";
    const label = startIso === "NONE" ? "No slot selected" : formatSlotLabelForLang(new Date(startIso), lang);

    return {
      screen: `CONFIRM_${suf}`,
      data: {
        ...passthrough(data),
        doctor_choice: data.doctor_choice,
        doctor_display: data.doctor_display,
        slot_choice: startIso,
        slot_display: label,
      },
    };
  }

  if (screen.startsWith("MAIN_MENU_")) {
    const suf = languageSuffix(screen);
    const language = typeof data.language === "string" ? data.language : "";
    const menuChoice = typeof data.menu_choice === "string" ? data.menu_choice : "";
    const presetDoctorId = typeof data.preset_doctor_id === "string" ? data.preset_doctor_id : "";

    if (menuChoice === "book") {
      const patientPhone = typeof flow_token === "string" ? flow_token : "";
      const session = patientPhone
        ? await db.retellWhatsAppSession.findUnique({ where: { patientPhone }, select: { profileName: true } })
        : null;
      return {
        screen: `PATIENT_INTAKE_${suf}`,
        data: {
          language,
          preset_doctor_id: presetDoctorId,
          patient_name: session?.profileName ?? "",
          patient_phone: toLocalPhone(patientPhone),
        },
      };
    }

    if (menuChoice === "status") {
      return { screen: `STATUS_LOOKUP_${suf}`, data: { language, preset_doctor_id: presetDoctorId } };
    }

    if (menuChoice === "reschedule") {
      return { screen: `RESCHEDULE_LOOKUP_${suf}`, data: { language, preset_doctor_id: presetDoctorId } };
    }

    return { screen: `FAQ_MENU_${suf}`, data: { language, preset_doctor_id: presetDoctorId } };
  }

  if (screen.startsWith("STATUS_LOOKUP_")) {
    const suf = languageSuffix(screen);
    const lang = suf as Lang;
    const language = typeof data.language === "string" ? data.language : "";
    const patientName = typeof data.patient_name === "string" ? data.patient_name : "";

    const typedPhone = typeof data.patient_phone === "string" ? data.patient_phone.replace(/\D/g, "") : "";
    const patientPhone = typeof flow_token === "string" && flow_token ? flow_token : typedPhone;

    const presetDoctorId = typeof data.preset_doctor_id === "string" ? data.preset_doctor_id : "";
    const presetDoctor = presetDoctorId ? await db.doctor.findUnique({ where: { id: presetDoctorId }, include: { user: true } }) : null;
    const scopedDoctor = presetDoctor ? { id: presetDoctor.id, name: normalizeDoctorName(presetDoctor.user.name) } : undefined;

    const summary = await computeStatusSummary(lang, patientPhone, patientName, scopedDoctor);
    return { screen: `STATUS_RESULT_${suf}`, data: { language, summary_text: summary } };
  }

  if (screen.startsWith("RESCHEDULE_LOOKUP_")) {
    const suf = languageSuffix(screen);
    const lang = suf as Lang;
    const language = typeof data.language === "string" ? data.language : "";
    const patientName = typeof data.patient_name === "string" ? data.patient_name : "";

    const typedPhone = typeof data.patient_phone === "string" ? data.patient_phone.replace(/\D/g, "") : "";
    const patientPhone = typeof flow_token === "string" && flow_token ? flow_token : typedPhone;

    const presetDoctorId = typeof data.preset_doctor_id === "string" ? data.preset_doctor_id : "";
    const presetDoctor = presetDoctorId ? await db.doctor.findUnique({ where: { id: presetDoctorId }, include: { user: true } }) : null;
    const scopedDoctorName = presetDoctor ? await localize(normalizeDoctorName(presetDoctor.user.name), lang) : undefined;

    const appointment = await findLatestAppointment(patientPhone, { activeOnly: true, patientName, doctorId: presetDoctor?.id });
    if (!appointment) {
      return {
        screen: `RESCHEDULE_SLOT_${suf}`,
        data: {
          language,
          appointment_id: "NONE",
          summary_text: buildNotFoundSummary(lang, "reschedule", scopedDoctorName),
          slots: [{ id: "NONE", title: "—" }],
        },
      };
    }

    const slots = await getUpcomingSlots(appointment.doctorId, { limit: 3 });
    const doctorName = await localize(normalizeDoctorName(appointment.doctor.user.name), lang);
    if (slots.length === 0) {
      return {
        screen: `RESCHEDULE_SLOT_${suf}`,
        data: {
          language,
          appointment_id: "NONE",
          summary_text: buildNoSlotsSummary(lang, doctorName),
          slots: [{ id: "NONE", title: "—" }],
        },
      };
    }

    return {
      screen: `RESCHEDULE_SLOT_${suf}`,
      data: {
        language,
        appointment_id: appointment.id,
        summary_text: buildReschedulePrompt(lang, doctorName),
        slots: slots.map((s) => ({ id: s.startIso, title: formatSlotLabelForLang(new Date(s.startIso), lang) })),
      },
    };
  }

  if (screen.startsWith("RESCHEDULE_SLOT_")) {
    const suf = languageSuffix(screen);
    const lang = suf as Lang;
    const language = typeof data.language === "string" ? data.language : "";
    const appointmentId = typeof data.appointment_id === "string" ? data.appointment_id : "NONE";
    const newSlotChoice = typeof data.new_slot_choice === "string" ? data.new_slot_choice : "NONE";

    if (appointmentId === "NONE" || newSlotChoice === "NONE") {
      return {
        screen: `RESCHEDULE_CONFIRM_${suf}`,
        data: { language, appointment_id: "NONE", new_slot_choice: "NONE", summary_text: buildRescheduleNoneSummary(lang) },
      };
    }

    const appointment = await db.appointment.findUnique({ where: { id: appointmentId }, include: { doctor: { include: { user: true } } } });
    if (!appointment) {
      return {
        screen: `RESCHEDULE_CONFIRM_${suf}`,
        data: { language, appointment_id: "NONE", new_slot_choice: "NONE", summary_text: buildRescheduleNoneSummary(lang) },
      };
    }

    const newLabel = formatSlotLabelForLang(new Date(newSlotChoice), lang);
    const doctorName = await localize(normalizeDoctorName(appointment.doctor.user.name), lang);
    return {
      screen: `RESCHEDULE_CONFIRM_${suf}`,
      data: {
        language,
        appointment_id: appointment.id,
        new_slot_choice: newSlotChoice,
        summary_text: buildRescheduleConfirmSummary(lang, doctorName, newLabel),
      },
    };
  }

  if (screen.startsWith("FAQ_MENU_")) {
    const suf = languageSuffix(screen);
    const lang = suf as Lang;
    const language = typeof data.language === "string" ? data.language : "";
    const faqChoice = typeof data.faq_choice === "string" ? data.faq_choice : "";

    const presetDoctorId = typeof data.preset_doctor_id === "string" ? data.preset_doctor_id : "";
    const presetDoctor = presetDoctorId ? await db.doctor.findUnique({ where: { id: presetDoctorId }, include: { user: true } }) : null;
    let doctorContext: DoctorFaqContext | undefined;
    if (presetDoctor) {
      const [name, clinic, city] =
        lang === "EN"
          ? [normalizeDoctorName(presetDoctor.user.name), presetDoctor.clinicName ?? "", presetDoctor.city]
          : await Promise.all([
              localize(normalizeDoctorName(presetDoctor.user.name), lang),
              localize(presetDoctor.clinicName ?? "", lang),
              localize(presetDoctor.city, lang),
            ]);
      doctorContext = {
        name,
        fee: presetDoctor.consultationFee,
        availableDays: availableDaysFromJson(presetDoctor.availability),
        clinic,
        city,
      };
    }

    const verifiedDoctors = await db.doctor.findMany({
      where: { verificationStatus: "verified" },
      select: { specialty: true, consultationFee: true, city: true },
    });
    const rawSpecialties = [...new Set(verifiedDoctors.map((d) => d.specialty))].sort();
    const rawCities = [...new Set(verifiedDoctors.map((d) => d.city))].sort();
    const [translatedSpecialties, translatedCities] =
      lang === "EN" ? [{}, {}] : await Promise.all([translateAllCached(rawSpecialties, lang), translateAllCached(rawCities, lang)]);
    const generalContext: GeneralFaqContext = {
      doctorCount: verifiedDoctors.length,
      specialties: rawSpecialties.map((s) => (translatedSpecialties as Record<string, string>)[s] ?? s),
      feeMin: verifiedDoctors.length ? Math.min(...verifiedDoctors.map((d) => d.consultationFee)) : 0,
      feeMax: verifiedDoctors.length ? Math.max(...verifiedDoctors.map((d) => d.consultationFee)) : 0,
      cities: rawCities.map((c) => (translatedCities as Record<string, string>)[c] ?? c),
    };

    return {
      screen: `FAQ_ANSWER_${suf}`,
      data: { language, summary_text: getFaqAnswer(lang, faqChoice, generalContext, doctorContext) },
    };
  }

  return { data: { acknowledged: true } };
}
