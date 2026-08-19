import { describe, it, expect } from "vitest";
import { matchSpecialtyIn } from "./symptom-routing";
import type { SpecialtyRow } from "./data/specialties";

function specialty(name: string, keywords: string[], overrides: Partial<SpecialtyRow> = {}): SpecialtyRow {
  return { id: name, name, active: true, sortOrder: 0, keywords, ...overrides };
}

/**
 * These mirror the rows the catalogue migration seeds, in its sortOrder.
 * The point of asserting against real values rather than "SpecialtyA" is
 * that the bug this replaced was a naming one — rules returned
 * "Gynecologist" where Doctor.specialty stores "Gynecology", matched nothing,
 * and failed silently.
 */
const CATALOGUE: SpecialtyRow[] = [
  specialty("Cardiology", ["chest pain", "chest", "palpitation", "heart"], { sortOrder: 1 }),
  specialty("Dermatology", ["skin", "rash", "acne", "hair"], { sortOrder: 2 }),
  specialty("Dentist", ["tooth", "teeth", "gum", "dental"], { sortOrder: 3 }),
  specialty("Neurology", ["headache", "migraine", "seizure"], { sortOrder: 4 }),
  specialty("Psychiatry", ["anxiety", "depression", "stress", "sleep"], { sortOrder: 7 }),
  specialty("Gynecology", ["pregnan", "menstrual", "period"], { sortOrder: 8 }),
  specialty("Pediatrics", ["child", "infant", "baby"], { sortOrder: 9 }),
  specialty("General Physician", [], { sortOrder: 10 }),
];

describe("matchSpecialtyIn", () => {
  const CASES: [string, string][] = [
    ["I have a bad toothache", "Dentist"],
    ["itchy rash on my arm", "Dermatology"],
    ["chest pain since morning", "Cardiology"],
    ["migraine for two days", "Neurology"],
    ["feeling anxiety and can't sleep", "Psychiatry"],
    ["I think I am pregnant", "Gynecology"],
    ["my baby has a fever", "Pediatrics"],
  ];

  it.each(CASES)("routes %j to %s", (symptoms, expected) => {
    expect(matchSpecialtyIn(CATALOGUE, symptoms)).toBe(expected);
  });

  it("matches case-insensitively", () => {
    expect(matchSpecialtyIn(CATALOGUE, "SEVERE TOOTH PAIN")).toBe("Dentist");
  });

  it("returns null when nothing matches, so the caller shows every doctor", () => {
    expect(matchSpecialtyIn(CATALOGUE, "I would like a general check-up")).toBeNull();
    expect(matchSpecialtyIn(CATALOGUE, "   ")).toBeNull();
    expect(matchSpecialtyIn(CATALOGUE, "")).toBeNull();
  });

  it("never offers a specialty nobody can be booked into", () => {
    const retired = [specialty("Urology", ["kidney"], { active: false }), ...CATALOGUE];
    expect(matchSpecialtyIn(retired, "kidney stone pain")).toBeNull();
  });

  it("breaks keyword overlaps on sortOrder, so reordering the catalogue reorders routing", () => {
    const cardioFirst = [specialty("Cardiology", ["chest"], { sortOrder: 1 }), specialty("Dermatology", ["rash"], { sortOrder: 2 })];
    const dermFirst = [specialty("Dermatology", ["rash"], { sortOrder: 1 }), specialty("Cardiology", ["chest"], { sortOrder: 2 })];

    expect(matchSpecialtyIn(cardioFirst, "rash on my chest")).toBe("Cardiology");
    expect(matchSpecialtyIn(dermFirst, "rash on my chest")).toBe("Dermatology");
  });

  it("ignores a row whose keywords are empty rather than matching everything", () => {
    expect(matchSpecialtyIn([specialty("General Physician", [])], "anything at all")).toBeNull();
  });
});
