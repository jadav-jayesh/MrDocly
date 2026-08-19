import { describe, expect, it, vi, beforeEach } from "vitest";

const requireAdminMock = vi.fn();
const findUniqueMock = vi.fn();
const findFirstMock = vi.fn();
const countMock = vi.fn();
const createMock = vi.fn();
const updateMock = vi.fn();
const doctorCountMock = vi.fn();
const doctorUpdateManyMock = vi.fn();
const transactionMock = vi.fn();
const logAuditMock = vi.fn();
const invalidateMock = vi.fn();

vi.mock("@/lib/auth/guards", () => ({ requireAdmin: requireAdminMock }));
vi.mock("@/lib/auth/audit", () => ({ logAudit: logAuditMock }));
vi.mock("@/lib/request-info", () => ({ getClientIp: vi.fn().mockResolvedValue("1.2.3.4") }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/data/specialties", () => ({ invalidateSpecialtyCache: invalidateMock }));
vi.mock("@/lib/db", () => ({
  db: {
    specialty: {
      findUnique: findUniqueMock,
      findFirst: findFirstMock,
      count: countMock,
      create: createMock,
      update: updateMock,
    },
    doctor: { count: doctorCountMock, updateMany: doctorUpdateManyMock },
    $transaction: transactionMock,
  },
}));

const { createSpecialtyAction, updateSpecialtyAction, setSpecialtyActiveAction } = await import(
  "@/lib/actions/specialties"
);

const ADMIN = { id: "admin-1", email: "admin@example.com", name: "Admin", role: "admin" };

beforeEach(() => {
  requireAdminMock.mockReset().mockResolvedValue(ADMIN);
  findUniqueMock.mockReset().mockResolvedValue(null);
  findFirstMock.mockReset().mockResolvedValue(null);
  countMock.mockReset().mockResolvedValue(5);
  createMock.mockReset().mockResolvedValue({ id: "spec-new" });
  updateMock.mockReset().mockResolvedValue({});
  doctorCountMock.mockReset().mockResolvedValue(0);
  doctorUpdateManyMock.mockReset().mockResolvedValue({ count: 0 });
  // The action destructures the transaction's results, so the mock has to
  // resolve the array it was handed rather than a bare undefined.
  transactionMock.mockReset().mockImplementation(async (ops: unknown[]) => ops.map(() => ({ count: 0 })));
  logAuditMock.mockReset();
  invalidateMock.mockReset();
});

describe("createSpecialtyAction", () => {
  it("appends rather than inserting, so existing symptom routing is undisturbed", async () => {
    findFirstMock.mockResolvedValue({ sortOrder: 9 });

    const result = await createSpecialtyAction({ name: "Urology", keywords: "kidney\nbladder" });

    expect(result.success).toBe(true);
    expect(createMock).toHaveBeenCalledWith({
      data: { name: "Urology", keywords: JSON.stringify(["kidney", "bladder"]), sortOrder: 10 },
    });
  });

  it("lowercases and de-duplicates keywords, because matching lowercases the patient's text", async () => {
    await createSpecialtyAction({ name: "Urology", keywords: "Kidney\nKIDNEY, bladder\n\n" });

    expect(createMock.mock.calls[0]?.[0].data.keywords).toBe(JSON.stringify(["kidney", "bladder"]));
  });

  it("reports a duplicate as a field error rather than letting the unique index throw", async () => {
    findUniqueMock.mockResolvedValue({ id: "spec-1", name: "Cardiology" });

    const result = await createSpecialtyAction({ name: "Cardiology", keywords: "" });

    expect(result).toEqual({
      success: false,
      error: "That specialty already exists.",
      fieldErrors: { name: "Already in the list" },
    });
    expect(createMock).not.toHaveBeenCalled();
  });

  /**
   * The shape the browser actually posts. react-hook-form hands the form the
   * resolver's OUTPUT, so by the time the action re-parses, `keywords` is
   * already an array — a string-only field rejected its own output and the
   * admin saw "Expected string, received array" under a valid-looking
   * textarea. Every other test here passes the raw string, which is why none
   * of them caught it.
   */
  it("accepts the parsed array the client posts, not just the raw textarea string", async () => {
    const result = await createSpecialtyAction({ name: "Urology", keywords: ["kidney", "bladder"] });

    expect(result.success).toBe(true);
    expect(createMock.mock.calls[0]?.[0].data.keywords).toBe(JSON.stringify(["kidney", "bladder"]));
  });

  it("rejects a name that isn't a single line", async () => {
    const result = await createSpecialtyAction({ name: "Uro\nlogy", keywords: "" });
    expect(result.success).toBe(false);
    expect(createMock).not.toHaveBeenCalled();
  });
});

describe("updateSpecialtyAction", () => {
  it("renames the doctors holding it in the same transaction as the catalogue row", async () => {
    findUniqueMock.mockImplementation(async ({ where }: { where: { id?: string; name?: string } }) =>
      where.id === "spec-1" ? { id: "spec-1", name: "Gynecologist" } : null,
    );

    const result = await updateSpecialtyAction({
      id: "spec-1",
      name: "Gynecology",
      keywords: "pregnan",
      sortOrder: 8,
    });

    expect(result.success).toBe(true);
    // One call, two writes: a rename that updated the catalogue but not the
    // doctors would strand every one of them on a name no picker offers.
    expect(transactionMock).toHaveBeenCalledTimes(1);
    expect(updateMock).toHaveBeenCalledWith({
      where: { id: "spec-1" },
      data: { name: "Gynecology", keywords: JSON.stringify(["pregnan"]), sortOrder: 8 },
    });
    expect(doctorUpdateManyMock).toHaveBeenCalledWith({
      where: { specialty: "Gynecologist" },
      data: { specialty: "Gynecology" },
    });
  });

  it("accepts the parsed array the client posts", async () => {
    findUniqueMock.mockImplementation(async ({ where }: { where: { id?: string; name?: string } }) =>
      where.id === "spec-1" ? { id: "spec-1", name: "Psychiatry" } : null,
    );

    const result = await updateSpecialtyAction({
      id: "spec-1",
      name: "Psychiatry",
      keywords: ["anxiety", "panic attack"],
      sortOrder: 7,
    });

    expect(result.success).toBe(true);
    expect(updateMock.mock.calls[0]?.[0].data.keywords).toBe(JSON.stringify(["anxiety", "panic attack"]));
  });

  it("refuses to rename onto a name another specialty already holds", async () => {
    findUniqueMock.mockImplementation(async ({ where }: { where: { id?: string; name?: string } }) => {
      if (where.id === "spec-1") return { id: "spec-1", name: "Dentist" };
      if (where.name === "Cardiology") return { id: "spec-2", name: "Cardiology" };
      return null;
    });

    const result = await updateSpecialtyAction({ id: "spec-1", name: "Cardiology", keywords: "", sortOrder: 1 });

    expect(result.success).toBe(false);
    expect(transactionMock).not.toHaveBeenCalled();
  });
});

describe("setSpecialtyActiveAction", () => {
  it("keeps the last active specialty active, or nobody could register", async () => {
    findUniqueMock.mockResolvedValue({ id: "spec-1", name: "Cardiology" });
    countMock.mockResolvedValue(1);

    const result = await setSpecialtyActiveAction("spec-1", false);

    expect(result).toEqual({
      success: false,
      error: "At least one specialty has to stay active — doctors can't register without one.",
    });
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("retires rather than deletes, so the doctors holding it keep a valid value", async () => {
    findUniqueMock.mockResolvedValue({ id: "spec-1", name: "Cardiology" });
    doctorCountMock.mockResolvedValue(3);

    const result = await setSpecialtyActiveAction("spec-1", false);

    expect(result.success).toBe(true);
    expect(updateMock).toHaveBeenCalledWith({ where: { id: "spec-1" }, data: { active: false } });
    expect(logAuditMock.mock.calls[0]?.[0]).toMatchObject({
      action: "specialty.retire",
      metadata: { name: "Cardiology", doctorsHolding: 3 },
    });
  });

  it("never checks the active count when reactivating — that guard is one-directional", async () => {
    findUniqueMock.mockResolvedValue({ id: "spec-1", name: "Cardiology" });
    countMock.mockResolvedValue(1);

    const result = await setSpecialtyActiveAction("spec-1", true);

    expect(result.success).toBe(true);
    expect(updateMock).toHaveBeenCalledWith({ where: { id: "spec-1" }, data: { active: true } });
  });
});
