import { describe, expect, it, vi, beforeEach } from "vitest";

const requireDoctorMock = vi.fn();
const findUniqueMock = vi.fn();
const updateMock = vi.fn();
const doctorFindUniqueMock = vi.fn();
const appointmentCreateMock = vi.fn();
const appointmentCountMock = vi.fn();
const transactionMock = vi.fn();
const initiateRefundIfPaidMock = vi.fn();
const logAuditMock = vi.fn();

vi.mock("@/lib/auth/guards", () => ({ requireDoctor: requireDoctorMock }));
vi.mock("@/lib/auth/audit", () => ({ logAudit: logAuditMock }));
vi.mock("@/lib/refunds", () => ({ initiateRefundIfPaid: initiateRefundIfPaidMock }));
vi.mock("@/lib/request-info", () => ({ getClientIp: vi.fn().mockResolvedValue("1.2.3.4") }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/data/appointment-events", () => ({ recordAppointmentEvent: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: {
    appointment: { findUnique: findUniqueMock, update: updateMock },
    doctor: { findUnique: doctorFindUniqueMock },
    consultation: { upsert: vi.fn() },
    $transaction: transactionMock,
  },
}));

const { cancelAppointmentAction, startConsultationAction, addWalkInAction } = await import(
  "@/lib/actions/appointments"
);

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
  doctorFindUniqueMock.mockReset().mockResolvedValue({ consultationFee: 600, slotMinutes: 15 });
  appointmentCreateMock.mockReset().mockResolvedValue({ id: "apt-new" });
  appointmentCountMock.mockReset().mockResolvedValue(3);
  // Runs the callback against a tx client exposing just what the action uses.
  transactionMock
    .mockReset()
    .mockImplementation((fn) =>
      fn({ appointment: { count: appointmentCountMock, create: appointmentCreateMock } }),
    );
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

describe("startConsultationAction", () => {
  it("refuses an appointment scheduled for a later day", async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    findUniqueMock.mockResolvedValueOnce({ id: "apt-1", doctorId: "doc-1", scheduledFor: tomorrow });

    const result = await startConsultationAction("apt-1");

    // The list shows future bookings now, so this is reachable: starting one
    // early would pull it out of the day it belongs to.
    expect(result).toEqual({ success: false, error: "This appointment is on a later date." });
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("allows one earlier today", async () => {
    const earlierToday = new Date();
    earlierToday.setHours(0, 30, 0, 0);
    findUniqueMock.mockResolvedValueOnce({ id: "apt-1", doctorId: "doc-1", scheduledFor: earlierToday });
    transactionMock.mockResolvedValueOnce([]);

    const result = await startConsultationAction("apt-1");

    expect(result).toEqual({ success: true });
  });
});

describe("addWalkInAction", () => {
  const VALID = { patientName: "Ramesh Iyer", patientPhone: "+91 98765 43210", patientAge: "44", patientGender: "Male" };

  it("creates a confirmed walk-in at the current time with the doctor's fee", async () => {
    const result = await addWalkInAction(VALID);

    expect(result).toEqual({ success: true });
    const { data } = appointmentCreateMock.mock.calls[0]![0];
    expect(data.status).toBe("confirmed");
    expect(data.source).toBe("walkin");
    expect(data.fee).toBe(600);
    // Digits only, matching what the WhatsApp webhook stores, so this visit
    // shares one patient history with that patient's WhatsApp bookings.
    expect(data.patientPhone).toBe("919876543210");
    // Rank among today's live appointments, not "biggest token so far".
    expect(data.tokenNumber).toBe(4);
  });

  it("leaves the payment fields alone — cash at the desk is not a platform payment", async () => {
    const result = await addWalkInAction(VALID);

    expect(result).toEqual({ success: true });
    const { data } = appointmentCreateMock.mock.calls[0]![0];
    expect(data.paymentStatus).toBeUndefined();
    expect(data.commissionPercent).toBeUndefined();
    // And no earnings row: the mocked db has no `earningEntry`, so a ledger
    // write added here would fail this test rather than silently pay a doctor
    // for rupees MrDocly never received.
    expect(appointmentCreateMock).toHaveBeenCalledTimes(1);
  });

  it("rejects a walk-in with no usable phone number", async () => {
    const result = await addWalkInAction({ ...VALID, patientPhone: "12345" });

    expect(result).toEqual({ success: false, error: "Enter a valid phone number" });
    expect(appointmentCreateMock).not.toHaveBeenCalled();
  });

  it("rejects a blank name before touching the database", async () => {
    const result = await addWalkInAction({ ...VALID, patientName: " " });

    expect(result.success).toBe(false);
    expect(appointmentCreateMock).not.toHaveBeenCalled();
  });
});
