import { describe, expect, it, vi, beforeEach } from "vitest";

const requireDoctorMock = vi.fn();
const requireAdminMock = vi.fn();
const accountFindFirstMock = vi.fn();
const accountFindUniqueMock = vi.fn();
const accountUpdateMock = vi.fn();
const accountUpdateManyMock = vi.fn();
const settingsFindUniqueMock = vi.fn();
const entryFindManyMock = vi.fn();
const createPayoutForDoctorMock = vi.fn();
const transactionMock = vi.fn();

vi.mock("@/lib/auth/guards", () => ({ requireDoctor: requireDoctorMock, requireAdmin: requireAdminMock }));
vi.mock("@/lib/auth/audit", () => ({ logAudit: vi.fn() }));
vi.mock("@/lib/request-info", () => ({ getClientIp: vi.fn().mockResolvedValue("1.2.3.4") }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/data/payouts", () => ({
  createPayoutForDoctor: createPayoutForDoctorMock,
  markPayoutPaid: vi.fn(),
  markPayoutFailed: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
  db: {
    doctorPayoutAccount: {
      findFirst: accountFindFirstMock,
      findUnique: accountFindUniqueMock,
      update: accountUpdateMock,
      updateMany: accountUpdateManyMock,
    },
    platformSettings: { findUnique: settingsFindUniqueMock },
    earningEntry: { findMany: entryFindManyMock },
    $transaction: transactionMock,
  },
}));

const { setPrimaryPayoutAccountAction, createPayoutAction } = await import("@/lib/actions/payouts");

const DOCTOR = { id: "user-1", doctorId: "doc-1", name: "Dr. Test" };
const ADMIN = { id: "admin-1", name: "Ops" };

beforeEach(() => {
  requireDoctorMock.mockReset().mockResolvedValue(DOCTOR);
  requireAdminMock.mockReset().mockResolvedValue(ADMIN);
  accountFindFirstMock.mockReset();
  accountFindUniqueMock.mockReset();
  accountUpdateMock.mockReset();
  accountUpdateManyMock.mockReset();
  settingsFindUniqueMock.mockReset().mockResolvedValue({ minPayoutPaise: 50_000 });
  entryFindManyMock.mockReset().mockResolvedValue([{ netPaise: 200_000 }]);
  createPayoutForDoctorMock.mockReset().mockResolvedValue({ id: "payout-1", netPaise: 200_000 });
  transactionMock.mockReset().mockResolvedValue([]);
});

describe("setPrimaryPayoutAccountAction", () => {
  it("switches the destination to another of the doctor's own accounts", async () => {
    accountFindUniqueMock.mockResolvedValue({ id: "acct-upi", doctorId: "doc-1", method: "upi" });

    const result = await setPrimaryPayoutAccountAction("acct-upi");

    expect(result).toEqual({ success: true });
    // One transaction: clear every flag, then set this one. Two statements
    // outside a transaction could leave a doctor with no destination at all.
    expect(transactionMock).toHaveBeenCalledTimes(1);
  });

  it("refuses an account belonging to another doctor", async () => {
    accountFindUniqueMock.mockResolvedValue({ id: "acct-x", doctorId: "someone-else", method: "bank" });

    const result = await setPrimaryPayoutAccountAction("acct-x");

    // Without this check, guessing an id would re-point another doctor's
    // earnings at your own bank account.
    expect(result).toEqual({ success: false, error: "Payout account not found." });
    expect(transactionMock).not.toHaveBeenCalled();
  });
});

describe("createPayoutAction", () => {
  it("creates a payout when the chosen destination is verified", async () => {
    accountFindFirstMock.mockResolvedValue({ id: "acct-bank", isPrimary: true, status: "verified" });

    const result = await createPayoutAction("doc-1");

    expect(result).toEqual({ success: true });
    expect(createPayoutForDoctorMock).toHaveBeenCalledWith("doc-1", ADMIN.id);
  });

  it("blocks when the chosen destination is unverified, even though another account is verified", async () => {
    // findFirst is scoped to isPrimary — the verified bank account this
    // doctor also holds must not let money leave for the UPI ID nobody
    // approved.
    accountFindFirstMock.mockResolvedValue({ id: "acct-upi", isPrimary: true, status: "unverified" });

    const result = await createPayoutAction("doc-1");

    expect(result).toEqual({ success: false, error: "This doctor's payout destination isn't verified." });
    expect(createPayoutForDoctorMock).not.toHaveBeenCalled();
  });

  it("blocks when no destination has been chosen at all", async () => {
    accountFindFirstMock.mockResolvedValue(null);

    const result = await createPayoutAction("doc-1");

    expect(result.success).toBe(false);
    expect(createPayoutForDoctorMock).not.toHaveBeenCalled();
  });
});
