import assert from "node:assert/strict";
import { test } from "node:test";
import { matchSpecialtyFromSymptoms } from "./symptom-routing.js";

test("routes common symptom phrasings to the product's specialties", () => {
  const cases = [
    ["chest pain since this morning", "Cardiology"],
    ["my child has a fever", "Pediatrician"],
    ["toothache on the left side", "Dentist"],
    ["rash on my arm that itches", "Dermatology"],
    ["can't sleep, feeling anxious", "Psychiatrist"],
    ["migraine for three days", "Neurology"],
    ["sprained my ankle playing cricket", "Orthopedics"],
    ["blocked nose and sinus pressure", "ENT"],
  ];

  for (const [input, expected] of cases) {
    assert.equal(matchSpecialtyFromSymptoms(input).specialty, expected, `input: ${input}`);
  }
});

test("is case-insensitive", () => {
  assert.equal(matchSpecialtyFromSymptoms("CHEST PAIN").specialty, "Cardiology");
});

test("returns null rather than guessing when nothing matches", () => {
  // The product shows every doctor in this case — a wrong specialty is worse
  // than no specialty, because the patient books the wrong appointment.
  assert.deepEqual(matchSpecialtyFromSymptoms("just feeling generally unwell"), {
    specialty: null,
    matchedOn: null,
  });
});

test("rule order decides overlapping keywords", () => {
  // "hair" (Dermatology) is listed before "ear" (ENT); a phrase containing
  // both must resolve deterministically, not by object iteration luck.
  assert.equal(matchSpecialtyFromSymptoms("hair loss and ear pain").specialty, "Dermatology");
});

test("survives non-string input", () => {
  for (const input of [null, undefined, 42, {}]) {
    assert.equal(matchSpecialtyFromSymptoms(input).specialty, null);
  }
});
