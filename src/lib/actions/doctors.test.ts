import { describe, expect, it, vi, beforeEach } from "vitest";

const requireAdminMock = vi.fn();
const findUniqueMock = vi.fn();
const updateMock = vi.fn();
const logAuditMock = vi.fn();

vi.mock("@/lib/auth/guards", () => ({ requireAdmin: requireAdminMock }));
vi.mock("@/lib/auth/audit", () => ({ logAudit: logAuditMock }));
vi.mock("@/lib/request-info", () => ({ getClientIp: vi.fn().mockResolvedValue("1.2.3.4") }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: {
    doctor: {
      findUnique: findUniqueMock,
      update: updateMock,
    },
  },
}));

const { verifyDoctorAction, rejectDoctorAction } = await import("@/lib/actions/doctors");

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
  logAuditMock.mockReset();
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
