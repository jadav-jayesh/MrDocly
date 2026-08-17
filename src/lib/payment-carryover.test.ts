import { describe, expect, it, vi, beforeEach } from "vitest";

const findUniqueMock = vi.fn();
const updateMock = vi.fn();
const initiateRefundIfPaidMock = vi.fn();

vi.mock("@/lib/refunds", () => ({ initiateRefundIfPaid: initiateRefundIfPaidMock }));
vi.mock("@/lib/db", () => ({
  db: { appointment: { findUnique: findUniqueMock, update: updateMock } },
}));

const { releasePaymentForReplacement } = await import("@/lib/payment-carryover");

const PAID = {
  id: "apt-old",
  paymentStatus: "paid",
  paymentAmountPaise: 50_000,
  phonepeOrderId: "apt-old",
  commissionPercent: 10,
  commissionAmountPaise: 5_000,
};

beforeEach(() => {
  findUniqueMock.mockReset().mockResolvedValue(null);
  updateMock.mockReset();
  initiateRefundIfPaidMock.mockReset();
});

describe("releasePaymentForReplacement", () => {
  it("moves the payment off the cancelled row rather than copying it", async () => {
    const carried = await releasePaymentForReplacement(PAID);

    expect(carried).toEqual({
      amountPaise: 50_000,
      orderId: "apt-old",
      commissionPercent: 10,
      commissionAmountPaise: 5_000,
    });
    // The bug this guards: the old row staying paymentStatus "paid" with its
    // commission intact, so the same rupees are counted on two rows.
    expect(updateMock).toHaveBeenCalledWith({
      where: { id: "apt-old" },
      data: {
        status: "cancelled",
        paymentStatus: null,
        paymentAmountPaise: null,
        paymentCompletedAt: null,
        phonepeOrderId: null,
        commissionPercent: null,
        commissionAmountPaise: null,
      },
    });
  });

  it("hands the PhonePe order id to the replacement, so the money stays refundable", async () => {
    const carried = await releasePaymentForReplacement(PAID);
    // @unique, so it can only be on one row — and initiateRefundIfPaid bails
    // without it, which would make a carried payment unrefundable forever.
    expect(carried?.orderId).toBe("apt-old");
  });

  it("keeps the original commission snapshot instead of re-rating the money", async () => {
    const carried = await releasePaymentForReplacement({ ...PAID, commissionPercent: 8, commissionAmountPaise: 4_000 });
    expect(carried).toMatchObject({ commissionPercent: 8, commissionAmountPaise: 4_000 });
  });

  it("refunds — and carries nothing — when the hold never actually completed", async () => {
    const pending = { ...PAID, paymentStatus: "pending", paymentAmountPaise: 50_000 };
    findUniqueMock.mockResolvedValue({ ...pending, doctor: { user: { name: "Dr. Test" } } });

    const carried = await releasePaymentForReplacement(pending);

    expect(carried).toBeNull();
    expect(initiateRefundIfPaidMock).toHaveBeenCalledTimes(1);
    // Nothing to strip — the row never held a captured payment.
    expect(updateMock).toHaveBeenCalledWith({
      where: { id: "apt-old" },
      data: { status: "cancelled" },
    });
  });

  it("carries nothing for a row that was never paid at all", async () => {
    const carried = await releasePaymentForReplacement({
      ...PAID,
      paymentStatus: null,
      paymentAmountPaise: null,
      phonepeOrderId: null,
      commissionPercent: null,
      commissionAmountPaise: null,
    });
    expect(carried).toBeNull();
  });
});
