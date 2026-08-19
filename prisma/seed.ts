import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const db = new PrismaClient();

const ARGON2_OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

function todayAt(hours: number, minutes: number): Date {
  return dayOffsetAt(0, hours, minutes);
}

/** `dayOffset` days from today at a local wall-clock time — negative for the past. */
function dayOffsetAt(dayOffset: number, hours: number, minutes: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hours, minutes, 0, 0);
  return d;
}

type DoctorFields = {
  specialty: string;
  qualification: string;
  registrationNumber: string;
  city: string;
  clinicName: string;
  consultationFee: number;
  yearsExperience: number;
  languages: string;
  about: string;
};

/** Weekly hours in the shape `src/lib/validation/profile.ts` validates. */
type Week = Record<string, { enabled: boolean; sessions: { start: string; end: string; maxPatients: number }[] }>;

/**
 * Builds a full seven-day availability object from the days that are
 * actually worked, so each doctor below only has to state their real hours
 * instead of repeating five disabled weekend entries. One session per
 * listed day, 1 patient per slot by default — pass a 3rd tuple element to
 * set a different maxPatients. Doctors needing multiple sessions in one
 * day are seeded with a plain inline `sessions: [...]` array instead.
 */
function week(open: Record<string, [string, string] | [string, string, number]>): string {
  const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  const result: Week = {};
  for (const day of days) {
    const hours = open[day];
    result[day] = hours
      ? { enabled: true, sessions: [{ start: hours[0], end: hours[1], maxPatients: hours[2] ?? 1 }] }
      : { enabled: false, sessions: [] };
  }
  return JSON.stringify(result);
}

/**
 * Upserts a demo doctor and unconditionally resets their verification
 * state back to "pending" on every run — this is what makes the seed a
 * real reset button, not just a first-run bootstrap. The e2e suite (and
 * anyone testing verify/reject by hand) mutates these rows; re-seeding is
 * how you get back to a known starting point.
 */
async function upsertPendingDoctor(email: string, name: string, passwordHash: string, fields: DoctorFields) {
  const user = await db.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name,
      passwordHash,
      role: "doctor",
      doctor: { create: { ...fields, verificationStatus: "pending" } },
    },
    include: { doctor: true },
  });

  await db.doctor.update({
    where: { userId: user.id },
    data: {
      ...fields,
      verificationStatus: "pending",
      verifiedAt: null,
      rejectionReason: null,
      reviewedAt: null,
      reviewedById: null,
    },
  });
}

/**
 * The verified half of the roster — what the marketing site's public
 * listing (`GET /api/public/doctors`) actually renders.
 *
 * Same upsert-then-force-state shape as `upsertPendingDoctor`, for the same
 * reason: re-running the seed has to be a reset, so a doctor an admin
 * rejected by hand while testing comes back verified rather than staying
 * rejected and quietly vanishing from the public listing.
 *
 * `photoUrl` is deliberately LEFT ALONE — neither set nor cleared.
 *
 * These rows are never given a stock portrait: that would put a photo of a
 * real person who is not this doctor on a page that says "verified", and the
 * consumer renders an initials avatar when it's null anyway, which is the
 * honest default and the path production takes for every doctor who hasn't
 * uploaded one.
 *
 * But it must not be reset to null either, which it used to be. There IS an
 * upload flow now (`updateProfilePhotoAction`), so a doctor's real uploaded
 * photo lives in this column — and forcing it back to null on every seed run
 * silently unlinked it, leaving the file orphaned under public/uploads and
 * the profile back to initials. "Re-running the seed is a reset" applies to
 * the state this script owns, not to a doctor's own uploaded content.
 */
/**
 * Demo review authors. Real Review rows, because `Doctor.rating` and
 * `Doctor.reviewCount` are a cache OF this table — writing the columns
 * directly, as this seed used to, published "402 reviews" for a doctor with
 * none, and guaranteed a cliff the first time a real patient rated them:
 * recomputeDoctorRating would replace 402 with 1.
 *
 * Counts are deliberately small. A seed exists to make the product legible,
 * and a demo clinic with a few dozen reviews is legible; four hundred is a
 * claim nobody can check being restated in a fixture.
 */
const REVIEW_AUTHORS = [
  "Meera P.", "Arjun K.", "Sunita R.", "Vikram S.", "Priya N.", "Rahul D.",
  "Anjali M.", "Nikhil T.", "Kavya B.", "Farhan A.", "Deepa V.", "Sanjay G.",
];

const REVIEW_COMMENTS = [
  "Explained everything clearly and did not rush.",
  "Booking on WhatsApp was genuinely easy.",
  "Clinic ran on time. Rare and appreciated.",
  "Listened properly before prescribing anything.",
  "Follow-up advice was practical.",
  "Would go back without hesitation.",
];

/**
 * Builds `count` reviews averaging close to `target`, deterministically —
 * a seed that produces different numbers each run makes any screenshot or
 * test that quotes them a liar.
 */
function demoReviews(doctorId: string, target: number, count: number) {
  return Array.from({ length: count }, (_, i) => {
    // Alternate a point above and below the target so the mean lands on it,
    // and clamp into the 1-5 the schema allows.
    const drift = i % 5 === 0 ? -1 : i % 3 === 0 ? 0 : 1;
    const rating = Math.min(5, Math.max(1, Math.round(target) + (target >= 4.5 ? Math.min(0, drift) : drift)));
    return {
      doctorId,
      patientName: REVIEW_AUTHORS[i % REVIEW_AUTHORS.length]!,
      rating,
      comment: REVIEW_COMMENTS[i % REVIEW_COMMENTS.length]!,
    };
  });
}

async function upsertVerifiedDoctor(
  email: string,
  name: string,
  passwordHash: string,
  fields: DoctorFields & { availability: string; rating: number; reviewCount: number },
) {
  const { rating: targetRating, reviewCount: targetCount, ...doctorFields } = fields;

  const verifiedState = {
    ...doctorFields,
    verificationStatus: "verified",
    verifiedAt: new Date(),
    rejectionReason: null,
    reviewedAt: new Date(),
    reviewedById: null,
  };

  const user = await db.user.upsert({
    where: { email },
    update: { name, active: true },
    create: { email, name, passwordHash, role: "doctor", doctor: { create: verifiedState } },
    include: { doctor: true },
  });

  await db.doctor.update({ where: { userId: user.id }, data: verifiedState });

  const doctorId = user.doctor!.id;
  // Replaced wholesale rather than topped up, so re-seeding is the reset it
  // claims to be — and so a real patient review never sits alongside demo
  // ones without any way to tell them apart.
  await db.review.deleteMany({ where: { doctorId } });
  // Scaled down from the counts the old seed asserted: those were three
  // digits with nothing behind them.
  const count = Math.max(4, Math.min(24, Math.round(targetCount / 20)));
  await db.review.createMany({ data: demoReviews(doctorId, targetRating, count) });

  await recomputeSeededRating(doctorId);
}

/**
 * The same derivation the product runs after every real review
 * (src/lib/data/doctor-rating.ts). Duplicated here rather than imported
 * because this script runs outside Next and that module is `server-only`;
 * kept to a few lines so the duplication cannot drift far.
 */
async function recomputeSeededRating(doctorId: string) {
  const agg = await db.review.aggregate({
    where: { doctorId },
    _avg: { rating: true },
    _count: { rating: true },
  });
  await db.doctor.update({
    where: { id: doctorId },
    data: {
      rating: agg._count.rating > 0 ? Math.round((agg._avg.rating ?? 0) * 10) / 10 : null,
      reviewCount: agg._count.rating,
    },
  });
}

/**
 * The specialty catalogue, seeded from what used to be a hardcoded
 * SPECIALTIES array. `update: {}` so a re-seed never overwrites keywords or
 * ordering an admin has since edited — the same rule the doctor upserts
 * follow.
 *
 * sortOrder decides both the order of every picker and, where keywords
 * overlap, which specialty a WhatsApp patient is routed to first.
 */
const SPECIALTY_CATALOGUE: { name: string; keywords: string[] }[] = [
  { name: "Cardiology", keywords: ["chest pain", "chest", "palpitation", "heart", "blood pressure"] },
  { name: "Dermatology", keywords: ["skin", "rash", "acne", "hair loss", "hair fall", "hair", "nail", "allergy"] },
  { name: "Dentist", keywords: ["tooth", "teeth", "gum", "dental", "cavity"] },
  {
    name: "Neurology",
    keywords: ["headache", "migraine", "seizure", "numbness", "dizzi", "muscle weakness", "muscle spasm", "tremor", "vision", "eye", "blurred", "double vision"],
  },
  { name: "Orthopedics", keywords: ["bone", "joint", "fracture", "back pain", "sports injury", "sprain"] },
  { name: "ENT", keywords: ["ear", "nose", "throat", "sinus", "hearing"] },
  { name: "Psychiatry", keywords: ["anxiety", "depression", "stress", "sleep", "mental health"] },
  { name: "Gynecology", keywords: ["pregnan", "menstrual", "period", "reproductive"] },
  { name: "Pediatrics", keywords: ["child", "infant", "baby", "toddler"] },
  { name: "General Physician", keywords: [] },
];

async function main() {
  console.log("Seeding dev data…");

  // --- Specialty catalogue (every doctor below picks from it) ---
  for (const [index, specialty] of SPECIALTY_CATALOGUE.entries()) {
    await db.specialty.upsert({
      where: { name: specialty.name },
      update: {},
      create: {
        name: specialty.name,
        sortOrder: index + 1,
        keywords: JSON.stringify(specialty.keywords),
      },
    });
  }

  // --- Admin account ---
  const adminPasswordHash = await hash("AdminPass123!", ARGON2_OPTIONS);
  await db.user.upsert({
    where: { email: "admin@mrdocly.test" },
    update: {},
    create: {
      email: "admin@mrdocly.test",
      name: "Ops Admin",
      passwordHash: adminPasswordHash,
      role: "admin",
    },
  });

  // --- Verified doctor with a full day of demo appointments/consultations ---
  const doctorPasswordHash = await hash("DemoPass123!", ARGON2_OPTIONS);

  const doctorUser = await db.user.upsert({
    where: { email: "doctor@mrdocly.test" },
    update: {},
    create: {
      email: "doctor@mrdocly.test",
      name: "Dr. Chetan Shah",
      passwordHash: doctorPasswordHash,
      role: "doctor",
      doctor: {
        create: {
          specialty: "Cardiology",
          qualification: "MBBS, MD (Cardiology)",
          registrationNumber: "GJ-MED-48213",
          city: "Ahmedabad",
          clinicName: "Shah Heart Clinic",
          consultationFee: 600,
          yearsExperience: 12,
          languages: JSON.stringify(["English", "Hindi", "Gujarati"]),
          about: "Cardiologist focused on preventive care and long-term patient relationships.",
          // Monday demonstrates two sessions in one day, the second with
          // room for 2 patients per slot — the two features this schema
          // shape was built for, both visible without extra manual setup.
          availability: JSON.stringify({
            mon: {
              enabled: true,
              sessions: [
                { start: "09:00", end: "13:00", maxPatients: 1 },
                { start: "16:00", end: "19:00", maxPatients: 2 },
              ],
            },
            tue: { enabled: true, sessions: [{ start: "09:00", end: "17:00", maxPatients: 1 }] },
            wed: { enabled: true, sessions: [{ start: "09:00", end: "17:00", maxPatients: 1 }] },
            thu: { enabled: true, sessions: [{ start: "09:00", end: "17:00", maxPatients: 1 }] },
            fri: { enabled: true, sessions: [{ start: "09:00", end: "13:00", maxPatients: 1 }] },
            sat: { enabled: false, sessions: [] },
            sun: { enabled: false, sessions: [] },
          }),
          verificationStatus: "verified",
          verifiedAt: new Date(),
          rating: 4.8,
          reviewCount: 132,
        },
      },
    },
    include: { doctor: true },
  });

  const doctorId = doctorUser.doctor!.id;

  // Clear old demo appointments so re-running the seed is idempotent.
  await db.consultation.deleteMany({ where: { doctorId } });
  await db.appointment.deleteMany({ where: { doctorId } });

  const patients = [
    { name: "Rakesh Patel", phone: "+919810012345", age: 54, gender: "Male", complaint: "Chest tightness on exertion" },
    { name: "Meera Shah", phone: "+919810012346", age: 41, gender: "Female", complaint: "Palpitations, occasional dizziness" },
    { name: "Asha Mehta", phone: "+919810012347", age: 63, gender: "Female", complaint: "Follow-up: blood pressure review" },
    { name: "Imran Qureshi", phone: "+919810012348", age: 48, gender: "Male", complaint: "Shortness of breath" },
    { name: "Priya Nair", phone: "+919810012349", age: 35, gender: "Female", complaint: "Routine cardiac checkup" },
  ];

  await db.appointment.create({
    data: {
      doctorId,
      patientName: patients[0]!.name,
      patientPhone: patients[0]!.phone,
      patientAge: patients[0]!.age,
      patientGender: patients[0]!.gender,
      chiefComplaint: patients[0]!.complaint,
      tokenNumber: 1,
      scheduledFor: todayAt(9, 0),
      fee: 600,
      status: "in_consultation",
      consultation: { create: { doctorId, status: "draft" } },
    },
  });

  await db.appointment.create({
    data: {
      doctorId,
      patientName: patients[1]!.name,
      patientPhone: patients[1]!.phone,
      patientAge: patients[1]!.age,
      patientGender: patients[1]!.gender,
      chiefComplaint: patients[1]!.complaint,
      tokenNumber: 2,
      scheduledFor: todayAt(9, 15),
      fee: 600,
      status: "confirmed",
    },
  });

  await db.appointment.create({
    data: {
      doctorId,
      patientName: patients[2]!.name,
      patientPhone: patients[2]!.phone,
      patientAge: patients[2]!.age,
      patientGender: patients[2]!.gender,
      chiefComplaint: patients[2]!.complaint,
      tokenNumber: 3,
      scheduledFor: todayAt(9, 30),
      fee: 600,
      status: "confirmed",
    },
  });

  await db.appointment.create({
    data: {
      doctorId,
      patientName: patients[3]!.name,
      patientPhone: patients[3]!.phone,
      patientAge: patients[3]!.age,
      patientGender: patients[3]!.gender,
      chiefComplaint: patients[3]!.complaint,
      tokenNumber: 4,
      scheduledFor: todayAt(8, 30),
      fee: 600,
      status: "completed",
      consultation: {
        create: {
          doctorId,
          subjective: "Reports mild breathlessness on climbing stairs, no chest pain.",
          objective: "BP 128/82, HR 78, SpO2 98%. Chest clear on auscultation.",
          assessment: "Likely deconditioning; no acute cardiac findings.",
          plan: "Advised graded exercise, review in 4 weeks.",
          prescription: JSON.stringify([
            { drug: "Aspirin", dosage: "75mg", frequency: "Once daily", durationDays: 30, notes: "After breakfast" },
          ]),
          consultationSummary: "Routine review, no acute findings, follow-up in 4 weeks.",
          status: "completed",
          completedAt: todayAt(8, 45),
        },
      },
    },
  });

  await db.appointment.create({
    data: {
      doctorId,
      patientName: patients[4]!.name,
      patientPhone: patients[4]!.phone,
      patientAge: patients[4]!.age,
      patientGender: patients[4]!.gender,
      chiefComplaint: patients[4]!.complaint,
      tokenNumber: 5,
      scheduledFor: todayAt(10, 0),
      fee: 600,
      status: "cancelled",
    },
  });

  // Off-today bookings, so the Appointments page's date ranges have
  // something to show on a fresh install: the doctor's diary is not just
  // "today", and a seed that only ever writes today's date makes the future
  // and past views look broken when they are in fact empty.
  await db.appointment.create({
    data: {
      doctorId,
      patientName: "Vikram Desai",
      patientPhone: "+919810012350",
      patientAge: 57,
      patientGender: "Male",
      chiefComplaint: "Post-angioplasty follow-up",
      tokenNumber: 1,
      scheduledFor: dayOffsetAt(1, 11, 0),
      fee: 600,
      status: "confirmed",
      source: "whatsapp",
    },
  });

  await db.appointment.create({
    data: {
      doctorId,
      patientName: "Sunita Rao",
      patientPhone: "+919810012351",
      patientAge: 44,
      patientGender: "Female",
      chiefComplaint: "Ankle swelling",
      tokenNumber: 1,
      // Cancelled, and last week: this row exists only in the Appointments
      // page's past view — it never produced a consultation, so the
      // consultation history cannot show it.
      scheduledFor: dayOffsetAt(-7, 10, 0),
      fee: 600,
      status: "cancelled",
      source: "whatsapp",
    },
  });

  // --- Two pending doctors for the admin verification-queue UI ---
  // Two, not one: the e2e suite has both a read-only test (list rendering,
  // filter, the reject dialog's validation gate — never confirms) and a
  // real mutating test (actually rejects one). Sharing a single fixture
  // between "reads pending state" and "changes pending state" tests is a
  // race the moment they run in parallel workers — Priya stays untouched
  // for the read paths, Neha is the one the mutating test is allowed to
  // reject.
  await upsertPendingDoctor("priya.nair@mrdocly.test", "Dr. Priya Nair", doctorPasswordHash, {
    specialty: "Pediatrics",
    qualification: "MBBS, DCH",
    registrationNumber: "GJ-MED-51902",
    city: "Surat",
    clinicName: "Little Steps Clinic",
    consultationFee: 500,
    yearsExperience: 6,
    languages: JSON.stringify(["English", "Hindi", "Gujarati"]),
    about: "Pediatrician focused on early childhood development.",
  });

  await upsertPendingDoctor("neha.verma@mrdocly.test", "Dr. Neha Verma", doctorPasswordHash, {
    specialty: "Dermatology",
    qualification: "MBBS, MD (Dermatology)",
    registrationNumber: "GJ-MED-63210",
    city: "Vadodara",
    clinicName: "Skin & Glow Clinic",
    consultationFee: 550,
    yearsExperience: 4,
    languages: JSON.stringify(["English", "Hindi", "Gujarati"]),
    about: "Dermatologist specializing in acne and pigmentation.",
  });

  // --- Verified doctors, one per specialty the public listing shows ---
  // Distinct people from the two pending fixtures above on purpose: those
  // two are the admin verification queue's test data and the e2e suite
  // asserts they are pending, so they can't double as public listing rows.
  //
  // The hours differ per doctor rather than being copy-pasted, because the
  // listing's "next available" pill is computed from exactly this column —
  // identical hours everywhere would make every card show the same time and
  // hide any bug in that calculation behind a plausible-looking screenshot.
  await upsertVerifiedDoctor("ananya.deshmukh@mrdocly.test", "Dr. Ananya Deshmukh", doctorPasswordHash, {
    specialty: "Dermatology",
    qualification: "MBBS, MD (Dermatology)",
    registrationNumber: "GJ-MED-40118",
    city: "Ahmedabad",
    clinicName: "Radiance Skin & Hair Clinic",
    consultationFee: 700,
    yearsExperience: 9,
    languages: JSON.stringify(["English", "Hindi", "Gujarati"]),
    about: "Dermatologist treating acne, pigmentation and hair loss, with a focus on evidence-based routines over quick fixes.",
    availability: week({
      mon: ["10:00", "19:30"],
      tue: ["10:00", "19:30"],
      wed: ["10:00", "19:30"],
      thu: ["10:00", "19:30"],
      fri: ["10:00", "19:30"],
      sat: ["10:00", "14:00"],
    }),
    rating: 4.9,
    reviewCount: 214,
  });

  await upsertVerifiedDoctor("rohit.bhatt@mrdocly.test", "Dr. Rohit Bhatt", doctorPasswordHash, {
    specialty: "General Physician",
    qualification: "MBBS, MD (General Medicine)",
    registrationNumber: "GJ-MED-33265",
    city: "Nadiad",
    clinicName: "Bhatt Family Clinic",
    consultationFee: 400,
    yearsExperience: 14,
    languages: JSON.stringify(["English", "Hindi", "Gujarati"]),
    about: "Family physician handling fever, infections, diabetes and blood-pressure follow-ups for patients of every age.",
    availability: week({
      mon: ["09:00", "20:00"],
      tue: ["09:00", "20:00"],
      wed: ["09:00", "20:00"],
      thu: ["09:00", "20:00"],
      fri: ["09:00", "20:00"],
      sat: ["09:00", "20:00"],
      sun: ["10:00", "13:00"],
    }),
    rating: 4.8,
    reviewCount: 386,
  });

  await upsertVerifiedDoctor("kavita.iyer@mrdocly.test", "Dr. Kavita Iyer", doctorPasswordHash, {
    specialty: "Pediatrics",
    qualification: "MBBS, DCH, MD (Pediatrics)",
    registrationNumber: "GJ-MED-45907",
    city: "Vadodara",
    clinicName: "Sunshine Children's Clinic",
    consultationFee: 550,
    yearsExperience: 11,
    languages: JSON.stringify(["English", "Hindi", "Marathi"]),
    about: "Pediatrician covering newborn care, vaccination schedules and childhood growth concerns.",
    availability: week({
      mon: ["09:30", "18:00"],
      tue: ["09:30", "18:00"],
      wed: ["09:30", "18:00"],
      thu: ["09:30", "18:00"],
      fri: ["09:30", "18:00"],
      sat: ["09:30", "13:00"],
    }),
    rating: 4.9,
    reviewCount: 178,
  });

  await upsertVerifiedDoctor("sameer.trivedi@mrdocly.test", "Dr. Sameer Trivedi", doctorPasswordHash, {
    specialty: "Psychiatry",
    qualification: "MBBS, MD (Psychiatry)",
    registrationNumber: "GJ-MED-52840",
    city: "Ahmedabad",
    clinicName: "Mindful Care Centre",
    consultationFee: 900,
    yearsExperience: 8,
    languages: JSON.stringify(["English", "Hindi", "Gujarati"]),
    about: "Psychiatrist working with anxiety, depression and sleep disorders, in longer sessions than a standard OPD slot allows.",
    availability: week({
      mon: ["11:00", "19:00"],
      tue: ["15:00", "20:30"],
      wed: ["11:00", "19:00"],
      thu: ["15:00", "20:30"],
      fri: ["11:00", "19:00"],
    }),
    rating: 4.7,
    reviewCount: 96,
  });

  await upsertVerifiedDoctor("ritu.malhotra@mrdocly.test", "Dr. Ritu Malhotra", doctorPasswordHash, {
    specialty: "Gynecology",
    qualification: "MBBS, MS (Obstetrics & Gynaecology)",
    registrationNumber: "GJ-MED-29471",
    city: "Surat",
    clinicName: "Aarogya Women's Clinic",
    consultationFee: 800,
    yearsExperience: 16,
    languages: JSON.stringify(["English", "Hindi", "Gujarati"]),
    about: "Obstetrician and gynaecologist covering pregnancy care, PCOS and menopause management.",
    availability: week({
      mon: ["10:00", "18:30"],
      tue: ["10:00", "18:30"],
      wed: ["10:00", "18:30"],
      thu: ["10:00", "18:30"],
      fri: ["10:00", "18:30"],
      sat: ["10:00", "15:00"],
    }),
    rating: 4.9,
    reviewCount: 402,
  });

  console.log("Seed complete.");
  console.log("Admin login:  admin@mrdocly.test / AdminPass123!");
  console.log("Doctor login: doctor@mrdocly.test / DemoPass123!");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
