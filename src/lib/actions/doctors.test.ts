import { describe, expect, it, vi, beforeEach } from "vitest";

const requireAdminMock = vi.fn();
const findUniqueMock = vi.fn();
const updateMock = vi.fn();
const userFindUniqueMock = vi.fn();
const userUpdateMock = vi.fn();
const transactionMock = vi.fn();
const logAuditMock = vi.fn();

vi.mock("@/lib/auth/guards", () => ({ requireAdmin: requireAdminMock }));
vi.mock("@/lib/auth/audit", () => ({ logAudit: logAuditMock }));
vi.mock("@/lib/request-info", () => ({ getClientIp: vi.fn().mockResolvedValue("1.2.3.4") }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
/**
 * The specialty catalogue is a table, so membership is a server-side lookup
 * rather than a zod enum. Stubbed with the real check's shape — not a
 * blanket `true` — so "Astrology" is still rejected here for the reason it
 * would be in production.
 */
vi.mock("@/lib/data/specialties", () => ({
  isAssignableSpecialty: async (name: string, current?: string | null) =>
    (current != null && name === current) || ["Cardiology", "Dermatology", "Pediatrics"].includes(name),
}));

vi.mock("@/lib/db", () => ({
  db: {
    doctor: {
      findUnique: findUniqueMock,
      update: updateMock,
    },
    user: {
      findUnique: userFindUniqueMock,
      update: userUpdateMock,
    },
    $transaction: transactionMock,
  },
}));

const { verifyDoctorAction, rejectDoctorAction, adminUpdateDoctorProfileAction } = await import(
  "@/lib/actions/doctors"
);

/** Every field `adminDoctorProfileSchema` requires, so tests can vary one at a time. */
const PROFILE_INPUT = {
  name: "Dr. Test",
  email: "doc@example.com",
  specialty: "Cardiology",
  qualification: "MBBS, MD",
  registrationNumber: "MH-12345",
  city: "Pune",
  clinicName: "",
  yearsExperience: 9,
  consultationFee: 500,
  languages: [],
  about: "",
  availability: Object.fromEntries(
    ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => [d, { enabled: false, sessions: [] }]),
  ),
};

const ADMIN = { id: "admin-1", email: "admin@example.com", name: "Admin", role: "admin" };
const PENDING_DOCTOR = {
  id: "doc-1",
  verificationStatus: "pending",
  user: { name: "Dr. Test", email: "doc@example.com" },
};

beforeEach(() => {
  requireAdminMock.mockReset().mockResolvedValue(ADMIN);
  findUniqueMock.mockReset();
  updateMock.mockReset();
  userFindUniqueMock.mockReset();
  userUpdateMock.mockReset();
  transactionMock.mockReset().mockResolvedValue([]);
  logAuditMock.mockReset();
});

describe("adminUpdateDoctorProfileAction", () => {
  it("writes the new login email and logs it as its own audit event", async () => {
    findUniqueMock.mockResolvedValue({ ...PENDING_DOCTOR, userId: "user-1" });
    userFindUniqueMock.mockResolvedValue(null); // address is free

    const result = await adminUpdateDoctorProfileAction("doc-1", {
      ...PROFILE_INPUT,
      email: "New@Example.com",
    });

    expect(result).toEqual({ success: true });
    expect(userUpdateMock).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { name: "Dr. Test", email: "new@example.com" },
    });
    // Both addresses, or the account can't be tied to its earlier audit rows.
    const emailEvent = logAuditMock.mock.calls
      .map((call) => call[0])
      .find((event) => event.action === "user.email_change");
    expect(emailEvent?.metadata).toMatchObject({ from: "doc@example.com", to: "new@example.com" });
  });

  it("refuses an address another account already holds, without writing anything", async () => {
    findUniqueMock.mockResolvedValue({ ...PENDING_DOCTOR, userId: "user-1" });
    userFindUniqueMock.mockResolvedValue({ id: "someone-else", email: "taken@example.com" });

    const result = await adminUpdateDoctorProfileAction("doc-1", {
      ...PROFILE_INPUT,
      email: "taken@example.com",
    });

    expect(result).toMatchObject({ success: false, fieldErrors: { email: expect.any(String) } });
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("skips the uniqueness query entirely when the email is unchanged", async () => {
    findUniqueMock.mockResolvedValue({ ...PENDING_DOCTOR, userId: "user-1" });

    const result = await adminUpdateDoctorProfileAction("doc-1", PROFILE_INPUT);

    expect(result).toEqual({ success: true });
    expect(userFindUniqueMock).not.toHaveBeenCalled();
    expect(logAuditMock.mock.calls.map((call) => call[0].action)).not.toContain("user.email_change");
  });
});

describe("verifyDoctorAction", () => {
  it("verifies a pending doctor and records who reviewed it", async () => {
    findUniqueMock.mockResolvedValue(PENDING_DOCTOR);
    const result = await verifyDoctorAction("doc-1");
    expect(result).toEqual({ success: true });
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "doc-1" },
        data: expect.objectContaining({ verificationStatus: "verified", reviewedById: "admin-1" }),
      }),
    );
  });

  it("refuses to re-verify a doctor that isn't pending (already verified)", async () => {
    findUniqueMock.mockResolvedValue({ ...PENDING_DOCTOR, verificationStatus: "verified" });
    const result = await verifyDoctorAction("doc-1");
    expect(result).toEqual({ success: false, error: "This doctor isn't pending review anymore." });
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("returns an error for a non-existent doctor", async () => {
    findUniqueMock.mockResolvedValue(null);
    const result = await verifyDoctorAction("ghost");
    expect(result).toEqual({ success: false, error: "Doctor not found." });
  });
});

describe("rejectDoctorAction", () => {
  it("rejects a pending doctor with a valid reason", async () => {
    findUniqueMock.mockResolvedValue(PENDING_DOCTOR);
    const result = await rejectDoctorAction({ doctorId: "doc-1", reason: "Registration number invalid" });
    expect(result).toEqual({ success: true });
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          verificationStatus: "rejected",
          rejectionReason: "Registration number invalid",
        }),
      }),
    );
  });

  it("rejects the request itself when the reason is too short, before touching the DB", async () => {
    const result = await rejectDoctorAction({ doctorId: "doc-1", reason: "no" });
    expect(result.success).toBe(false);
    expect(findUniqueMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("refuses to reject a doctor that isn't pending (already rejected)", async () => {
    findUniqueMock.mockResolvedValue({ ...PENDING_DOCTOR, verificationStatus: "rejected" });
    const result = await rejectDoctorAction({ doctorId: "doc-1", reason: "Second look, still invalid" });
    expect(result).toEqual({ success: false, error: "This doctor isn't pending review anymore." });
    expect(updateMock).not.toHaveBeenCalled();
  });
});
