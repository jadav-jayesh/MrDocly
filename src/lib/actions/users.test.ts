import { describe, expect, it, vi, beforeEach } from "vitest";

const requireAdminMock = vi.fn();
const findUniqueMock = vi.fn();
const countMock = vi.fn();
const updateMock = vi.fn();
const revokeAllSessionsMock = vi.fn();
const logAuditMock = vi.fn();

vi.mock("@/lib/auth/guards", () => ({ requireAdmin: requireAdminMock }));
vi.mock("@/lib/auth/session", () => ({ revokeAllSessionsForUser: revokeAllSessionsMock }));
vi.mock("@/lib/auth/audit", () => ({ logAudit: logAuditMock }));
vi.mock("@/lib/request-info", () => ({ getClientIp: vi.fn().mockResolvedValue("1.2.3.4") }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: findUniqueMock,
      count: countMock,
      update: updateMock,
    },
  },
}));

const { setUserActiveAction } = await import("@/lib/actions/users");

const ADMIN = { id: "admin-1", email: "admin@example.com", name: "Admin", role: "admin" };

beforeEach(() => {
  requireAdminMock.mockReset().mockResolvedValue(ADMIN);
  findUniqueMock.mockReset();
  countMock.mockReset();
  updateMock.mockReset();
  revokeAllSessionsMock.mockReset();
  logAuditMock.mockReset();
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
