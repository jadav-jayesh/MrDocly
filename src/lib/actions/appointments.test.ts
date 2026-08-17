import { describe, expect, it, vi, beforeEach } from "vitest";

const requireDoctorMock = vi.fn();
const findUniqueMock = vi.fn();
const updateMock = vi.fn();
const initiateRefundIfPaidMock = vi.fn();
const logAuditMock = vi.fn();

vi.mock("@/lib/auth/guards", () => ({ requireDoctor: requireDoctorMock }));
vi.mock("@/lib/auth/audit", () => ({ logAudit: logAuditMock }));
vi.mock("@/lib/refunds", () => ({ initiateRefundIfPaid: initiateRefundIfPaidMock }));
vi.mock("@/lib/request-info", () => ({ getClientIp: vi.fn().mockResolvedValue("1.2.3.4") }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: {
    appointment: { findUnique: findUniqueMock, update: updateMock },
    consultation: { upsert: vi.fn() },
    $transaction: vi.fn(),
  },
}));

const { cancelAppointmentAction } = await import("@/lib/actions/appointments");

const DOCTOR = { id: "user-1", doctorId: "doc-1", name: "Dr. Test" };
const PAID_APPOINTMENT = {
  id: "apt-1",
  doctorId: "doc-1",
  paymentStatus: "paid",
  paymentAmountPaise: 50_000,
  phonepeOrderId: "apt-1",
};

beforeEach(() => {
  requireDoctorMock.mockReset().mockResolvedValue(DOCTOR);
  findUniqueMock.mockReset();
  updateMock.mockReset();
  initiateRefundIfPaidMock.mockReset();
  logAuditMock.mockReset();
});

describe("cancelAppointmentAction", () => {
  it("refunds a paid appointment it cancels", async () => {
    // First read is the ownership check, second is the doctor-included reload
    // the refund helper needs.
    findUniqueMock
      .mockResolvedValueOnce(PAID_APPOINTMENT)
      .mockResolvedValueOnce({ ...PAID_APPOINTMENT, doctor: { user: { name: "Dr. Test" } } });

    const result = await cancelAppointmentAction("apt-1");

    expect(result).toEqual({ success: true });
    expect(updateMock).toHaveBeenCalledWith({ where: { id: "apt-1" }, data: { status: "cancelled" } });
    // The bug this guards: cancelling used to leave the platform holding a
    // fee for a visit that will never happen.
    expect(initiateRefundIfPaidMock).toHaveBeenCalledTimes(1);
  });

  it("still cancels when the refund attempt itself is a no-op (never paid)", async () => {
    const unpaid = { ...PAID_APPOINTMENT, paymentStatus: null, paymentAmountPaise: null };
    findUniqueMock
      .mockResolvedValueOnce(unpaid)
      .mockResolvedValueOnce({ ...unpaid, doctor: { user: { name: "Dr. Test" } } });

    const result = await cancelAppointmentAction("apt-1");

    expect(result).toEqual({ success: true });
    expect(updateMock).toHaveBeenCalled();
    // Called unconditionally — the helper owns the "was this paid?" decision,
    // so there's only one place that rule can drift.
    expect(initiateRefundIfPaidMock).toHaveBeenCalledTimes(1);
  });

  it("refuses an appointment belonging to another doctor, without cancelling or refunding", async () => {
    findUniqueMock.mockResolvedValueOnce({ ...PAID_APPOINTMENT, doctorId: "someone-else" });

    const result = await cancelAppointmentAction("apt-1");

    expect(result).toEqual({ success: false, error: "Appointment not found." });
    expect(updateMock).not.toHaveBeenCalled();
    expect(initiateRefundIfPaidMock).not.toHaveBeenCalled();
  });
});
