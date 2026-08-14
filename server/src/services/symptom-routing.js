/**
 * Symptom → specialty matcher.
 *
 * A faithful port of `MediConnectAI/src/lib/symptom-routing.ts`, the rules the
 * real WhatsApp Flow uses to pick a specialty from what a patient types. The
 * landing page's "try it" box calls this so what a visitor sees is the
 * product's actual behaviour, not a marketing approximation.
 *
 * Keep this table in sync with the product when its rules change.
 */
const RULES = [
  {
    specialty: "Dermatology",
    keywords: ["skin", "rash", "acne", "hair loss", "hair fall", "hair", "nail", "allergy"],
  },
  { specialty: "Dentist", keywords: ["tooth", "teeth", "gum", "dental", "cavity"] },
  {
    specialty: "Cardiology",
    keywords: ["chest pain", "chest", "palpitation", "heart", "blood pressure"],
  },
  {
    specialty: "Neurology",
    keywords: [
      "headache",
      "migraine",
      "seizure",
      "numbness",
      "dizzi",
      "muscle weakness",
      "muscle spasm",
      "tremor",
      "vision",
      "eye",
      "blurred",
      "double vision",
    ],
  },
  {
    specialty: "Orthopedics",
    keywords: ["bone", "joint", "fracture", "back pain", "sports injury", "sprain"],
  },
  { specialty: "ENT", keywords: ["ear", "nose", "throat", "sinus", "hearing"] },
  {
    specialty: "Psychiatrist",
    keywords: ["anxiety", "depression", "stress", "sleep", "mental health"],
  },
  { specialty: "Gynecologist", keywords: ["pregnan", "menstrual", "period", "reproductive"] },
  { specialty: "Pediatrician", keywords: ["child", "infant", "baby", "toddler"] },
];

/**
 * @param {string} symptoms freeform patient text
 * @returns {{ specialty: string | null, matchedOn: string | null }}
 *   `specialty: null` means no rule fired — the product falls back to showing
 *   every doctor rather than guessing.
 */
export function matchSpecialtyFromSymptoms(symptoms) {
  if (typeof symptoms !== "string") return { specialty: null, matchedOn: null };
  const text = symptoms.toLowerCase();

  for (const rule of RULES) {
    const hit = rule.keywords.find((keyword) => text.includes(keyword));
    if (hit) return { specialty: rule.specialty, matchedOn: hit };
  }
  return { specialty: null, matchedOn: null };
}

export const routableSpecialties = RULES.map((rule) => rule.specialty);
