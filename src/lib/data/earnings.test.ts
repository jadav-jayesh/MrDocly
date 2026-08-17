import { describe, expect, it, vi, beforeEach } from "vitest";

const entryCreateMock = vi.fn();
const entryFindUniqueMock = vi.fn();
const entryUpdateManyMock = vi.fn();
const settingsFindUniqueMock = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    earningEntry: {
      create: entryCreateMock,
      findUnique: entryFindUniqueMock,
      updateMany: entryUpdateManyMock,
    },
    platformSettings: { findUnique: settingsFindUniqueMock },
  },
}));

const { creditConsultation, moveConsultationCredit, reverseConsultationCredit, promoteDueEntries } = await import(
  "@/lib/data/earnings"
);

const PAID_ENTRY = {
  id: "ee-1",
  doctorId: "doc-1",
  appointmentId: "apt-1",
  grossPaise: 50_000,
  commissionPaise: 5_000,
  netPaise: 45_000,
  status: "paid",
};

beforeEach(() => {
  entryCreateMock.mockReset();
  entryFindUniqueMock.mockReset();
  entryUpdateManyMock.mockReset();
  settingsFindUniqueMock.mockReset().mockResolvedValue({ payoutHoldDays: 3 });
});

describe("creditConsultation", () => {
  it("writes one on-hold entry for a captured payment", async () => {
    await creditConsultation({
      appointmentId: "apt-1",
      doctorId: "doc-1",
      grossPaise: 50_000,
      commissionPaise: 5_000,
    });

    expect(entryCreateMock).toHaveBeenCalledTimes(1);
    expect(entryCreateMock.mock.calls[0]?.[0].data).toMatchObject({
      appointmentId: "apt-1",
      doctorId: "doc-1",
      netPaise: 45_000,
      status: "pending",
    });
  });

  it("swallows a duplicate rather than failing the payment that confirmed a booking", async () => {
    // appointmentId is @unique, so a replayed webhook hits the constraint.
    // Bookkeeping must never be the reason a paid booking fails to confirm.
    entryCreateMock.mockRejectedValue(new Error("Unique constraint failed"));
    await expect(
      creditConsultation({ appointmentId: "apt-1", doctorId: "doc-1", grossPaise: 50_000, commissionPaise: 0 }),
    ).resolves.toBeUndefined();
  });
});

describe("moveConsultationCredit", () => {
  it("repoints the existing entry instead of creating a second one", async () => {
    await moveConsultationCredit("apt-old", "apt-new");

    expect(entryCreateMock).not.toHaveBeenCalled();
    expect(entryUpdateManyMock).toHaveBeenCalledWith({
      where: { appointmentId: "apt-old" },
      data: { appointmentId: "apt-new" },
    });
  });
});

describe("reverseConsultationCredit", () => {
  it("voids a credit that hasn't been paid out yet", async () => {
    entryFindUniqueMock.mockResolvedValue({ ...PAID_ENTRY, status: "payable" });

    await reverseConsultationCredit("apt-1");

    expect(entryCreateMock).not.toHaveBeenCalled(); // nothing to claw back
    expect(entryUpdateManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "ee-1", status: { in: ["pending", "payable"] } },
        data: expect.objectContaining({ status: "void" }),
      }),
    );
  });

  it("adds a negative clawback when the money has already gone out", async () => {
    entryFindUniqueMock.mockResolvedValue(PAID_ENTRY);

    await reverseConsultationCredit("apt-1");

    // The settled entry is left exactly as it is — editing a payout that has
    // already been transferred would make the ledger disagree with the bank.
    expect(entryUpdateManyMock).not.toHaveBeenCalled();
    expect(entryCreateMock.mock.calls[0]?.[0].data).toMatchObject({
      type: "refund_reversal",
      netPaise: -45_000,
      status: "payable",
      appointmentId: null,
    });
  });

  it("does nothing for an appointment with no ledger entry", async () => {
    entryFindUniqueMock.mockResolvedValue(null);
    await reverseConsultationCredit("apt-ancient");
    expect(entryCreateMock).not.toHaveBeenCalled();
    expect(entryUpdateManyMock).not.toHaveBeenCalled();
  });

  it("is idempotent — a second sweep over an already-voided entry does nothing", async () => {
    entryFindUniqueMock.mockResolvedValue({ ...PAID_ENTRY, status: "void" });
    await reverseConsultationCredit("apt-1");
    expect(entryCreateMock).not.toHaveBeenCalled();
    expect(entryUpdateManyMock).not.toHaveBeenCalled();
  });
});

describe("promoteDueEntries", () => {
  it("requires the hold elapsed, the visit completed, and no refund", async () => {
    await promoteDueEntries();

    const where = entryUpdateManyMock.mock.calls[0]?.[0].where;
    expect(where.status).toBe("pending");
    expect(where.availableAt.lte).toBeInstanceOf(Date);
    // A no-show that never reaches "completed" stays on hold rather than
    // quietly becoming payable.
    expect(where.appointment).toEqual({ is: { status: "completed", refundStatus: null } });
  });
});
