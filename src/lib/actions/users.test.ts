import { describe, expect, it, vi, beforeEach } from "vitest";

const requireAdminMock = vi.fn();
const findUniqueMock = vi.fn();
const countMock = vi.fn();
const updateMock = vi.fn();
const createMock = vi.fn();
const revokeAllSessionsMock = vi.fn();
const logAuditMock = vi.fn();

vi.mock("@/lib/auth/guards", () => ({ requireAdmin: requireAdminMock }));
vi.mock("@/lib/auth/session", () => ({ revokeAllSessionsForUser: revokeAllSessionsMock }));
vi.mock("@/lib/auth/audit", () => ({ logAudit: logAuditMock }));
vi.mock("@/lib/auth/password", () => ({ hashPassword: vi.fn().mockResolvedValue("hashed") }));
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
    user: {
      findUnique: findUniqueMock,
      count: countMock,
      update: updateMock,
      create: createMock,
    },
  },
}));

const { setUserActiveAction, addDoctorAction } = await import("@/lib/actions/users");

const DOCTOR_INPUT = {
  name: "Asha Rao",
  email: "Asha@Example.com",
  specialty: "Cardiology",
  qualification: "MBBS, MD",
  registrationNumber: "MH-12345",
  city: "Pune",
  yearsExperience: 9,
  consultationFee: 500,
};

const ADMIN = { id: "admin-1", email: "admin@example.com", name: "Admin", role: "admin" };

beforeEach(() => {
  requireAdminMock.mockReset().mockResolvedValue(ADMIN);
  findUniqueMock.mockReset();
  countMock.mockReset();
  updateMock.mockReset();
  createMock.mockReset().mockResolvedValue({ id: "doc-new" });
  revokeAllSessionsMock.mockReset();
  logAuditMock.mockReset();
});

/** First argument of the first call, asserted rather than indexed — `noUncheckedIndexedAccess` is on. */
function firstCallArg(mock: ReturnType<typeof vi.fn>) {
  const call = mock.mock.calls[0];
  if (!call) throw new Error("Expected the mock to have been called");
  return call[0];
}

describe("addDoctorAction", () => {
  it("creates the doctor already verified, so no second manual step is needed", async () => {
    findUniqueMock.mockResolvedValue(null);
    const result = await addDoctorAction(DOCTOR_INPUT);

    expect(result.success).toBe(true);
    const doctor = firstCallArg(createMock).data.doctor.create;
    expect(doctor.verificationStatus).toBe("verified");
    expect(doctor.verifiedAt).toBeInstanceOf(Date);
    // The creating admin owns the decision, same as verifyDoctorAction would.
    expect(doctor.reviewedById).toBe(ADMIN.id);
  });

  it("creates a doctor-role user with a hashed temp password it returns exactly once", async () => {
    findUniqueMock.mockResolvedValue(null);
    const result = await addDoctorAction(DOCTOR_INPUT);

    expect(result.success && result.tempPassword).toMatch(/^[A-Za-z2-9]{12}$/);
    const user = firstCallArg(createMock).data;
    expect(user.role).toBe("doctor");
    expect(user.passwordHash).toBe("hashed");
    // Normalized by the schema — the same address typed with capitals must
    // not slip past the unique constraint as a second account.
    expect(user.email).toBe("asha@example.com");
    // The plaintext must never reach the audit trail.
    expect(JSON.stringify(firstCallArg(logAuditMock))).not.toContain(
      result.success ? result.tempPassword : "",
    );
  });

  it("rejects a duplicate email as a field error rather than a Prisma crash", async () => {
    findUniqueMock.mockResolvedValue({ id: "existing", email: "asha@example.com" });
    const result = await addDoctorAction(DOCTOR_INPUT);

    expect(result).toMatchObject({ success: false, fieldErrors: { email: expect.any(String) } });
    expect(createMock).not.toHaveBeenCalled();
  });

  it("rejects invalid input before touching the database", async () => {
    const result = await addDoctorAction({ ...DOCTOR_INPUT, email: "not-an-email", specialty: "Astrology" });

    expect(result.success).toBe(false);
    expect(findUniqueMock).not.toHaveBeenCalled();
    expect(createMock).not.toHaveBeenCalled();
  });
});

describe("setUserActiveAction", () => {
  it("blocks an admin from deactivating their own account, before even querying the target", async () => {
    const result = await setUserActiveAction(ADMIN.id, false);
    expect(result).toEqual({ success: false, error: "You can't deactivate your own account." });
    expect(findUniqueMock).not.toHaveBeenCalled();
  });

  it("blocks deactivating the last active admin", async () => {
    findUniqueMock.mockResolvedValue({ id: "admin-2", email: "other-admin@example.com", role: "admin" });
    countMock.mockResolvedValue(0); // no other active admins besides the target
    const result = await setUserActiveAction("admin-2", false);
    expect(result).toEqual({ success: false, error: "Can't deactivate the last active admin account." });
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("allows deactivating an admin when another active admin still exists", async () => {
    findUniqueMock.mockResolvedValue({ id: "admin-2", email: "other-admin@example.com", role: "admin" });
    countMock.mockResolvedValue(1);
    const result = await setUserActiveAction("admin-2", false);
    expect(result).toEqual({ success: true });
    expect(updateMock).toHaveBeenCalledWith({ where: { id: "admin-2" }, data: { active: false } });
    expect(revokeAllSessionsMock).toHaveBeenCalledWith("admin-2");
  });

  it("allows deactivating a doctor without checking the admin-count guard at all", async () => {
    findUniqueMock.mockResolvedValue({ id: "doc-1", email: "doc@example.com", role: "doctor" });
    const result = await setUserActiveAction("doc-1", false);
    expect(result).toEqual({ success: true });
    expect(countMock).not.toHaveBeenCalled();
    expect(revokeAllSessionsMock).toHaveBeenCalledWith("doc-1");
  });

  it("reactivating never revokes sessions or triggers the last-admin check", async () => {
    findUniqueMock.mockResolvedValue({ id: "doc-1", email: "doc@example.com", role: "doctor" });
    const result = await setUserActiveAction("doc-1", true);
    expect(result).toEqual({ success: true });
    expect(countMock).not.toHaveBeenCalled();
    expect(revokeAllSessionsMock).not.toHaveBeenCalled();
  });

  it("returns an error when the target user doesn't exist", async () => {
    findUniqueMock.mockResolvedValue(null);
    const result = await setUserActiveAction("ghost", false);
    expect(result).toEqual({ success: false, error: "User not found." });
  });
});
