import "server-only";

/**
 * Deterministic keyword-based symptom → specialty matcher for the WhatsApp
 * Flow's Data Endpoint, which needs a fast synchronous answer (no LLM round
 * trip).
 */
const RULES: { specialty: string; keywords: string[] }[] = [
  { specialty: "Dermatology", keywords: ["skin", "rash", "acne", "hair loss", "hair fall", "hair", "nail", "allergy"] },
  { specialty: "Dentist", keywords: ["tooth", "teeth", "gum", "dental", "cavity"] },
  { specialty: "Cardiology", keywords: ["chest pain", "chest", "palpitation", "heart", "blood pressure"] },
  {
    specialty: "Neurology",
    keywords: ["headache", "migraine", "seizure", "numbness", "dizzi", "muscle weakness", "muscle spasm", "tremor", "vision", "eye", "blurred", "double vision"],
  },
  { specialty: "Orthopedics", keywords: ["bone", "joint", "fracture", "back pain", "sports injury", "sprain"] },
  { specialty: "ENT", keywords: ["ear", "nose", "throat", "sinus", "hearing"] },
  { specialty: "Psychiatrist", keywords: ["anxiety", "depression", "stress", "sleep", "mental health"] },
  { specialty: "Gynecologist", keywords: ["pregnan", "menstrual", "period", "reproductive"] },
  { specialty: "Pediatrician", keywords: ["child", "infant", "baby", "toddler"] },
];

/** Returns the best-matching specialty for freeform symptom text, or null if nothing matches (caller should show all doctors). */
export function matchSpecialtyFromSymptoms(symptoms: string): string | null {
  const text = symptoms.toLowerCase();
  for (const rule of RULES) {
    if (rule.keywords.some((kw) => text.includes(kw))) {
      return rule.specialty;
    }
  }
  return null;
}
