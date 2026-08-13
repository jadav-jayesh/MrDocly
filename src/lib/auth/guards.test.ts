import { describe, expect, it, vi, beforeEach } from "vitest";
import type { SessionUser } from "@/lib/auth/session";

const getCurrentUserMock = vi.fn<() => Promise<SessionUser | null>>();

vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: getCurrentUserMock,
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

const { requireAdmin, requireDoctor, requireDoctorAccount } = await import("@/lib/auth/guards");

const admin: SessionUser = {
  id: "u1",
  email: "admin@example.com",
  name: "Ops Admin",
  role: "admin",
  doctorId: null,
  verificationStatus: null,
};

const verifiedDoctor: SessionUser = {
  id: "u2",
  email: "doc@example.com",
  name: "Dr. Shah",
  role: "doctor",
  doctorId: "d1",
  verificationStatus: "verified",
};

beforeEach(() => {
  getCurrentUserMock.mockReset();
});

describe("requireAdmin", () => {
  it("redirects to /login when there is no session", async () => {
    getCurrentUserMock.mockResolvedValue(null);
    await expect(requireAdmin()).rejects.toThrow("REDIRECT:/login");
  });

  it("redirects to /login for a non-admin role (e.g. a doctor's session cookie landing here)", async () => {
    getCurrentUserMock.mockResolvedValue(verifiedDoctor);
    await expect(requireAdmin()).rejects.toThrow("REDIRECT:/login");
  });

  it("returns the user for a valid admin session", async () => {
    getCurrentUserMock.mockResolvedValue(admin);
    await expect(requireAdmin()).resolves.toEqual(admin);
  });
});

describe("requireDoctor", () => {
  it("redirects to /login when there is no session", async () => {
    getCurrentUserMock.mockResolvedValue(null);
    await expect(requireDoctor()).rejects.toThrow("REDIRECT:/login");
  });

  it("redirects to /login for a non-doctor role (e.g. an admin's session cookie landing here)", async () => {
    getCurrentUserMock.mockResolvedValue(admin);
    await expect(requireDoctor()).rejects.toThrow("REDIRECT:/login");
  });

  it("redirects to /login when the account has no linked doctorId (IDOR guard at the account level)", async () => {
    getCurrentUserMock.mockResolvedValue({ ...verifiedDoctor, doctorId: null });
    await expect(requireDoctor()).rejects.toThrow("REDIRECT:/login");
  });

  it("redirects to /pending-verification for an unverified doctor", async () => {
    getCurrentUserMock.mockResolvedValue({ ...verifiedDoctor, verificationStatus: "pending" });
    await expect(requireDoctor()).rejects.toThrow("REDIRECT:/pending-verification");
  });

  it("returns the user for a verified doctor", async () => {
    getCurrentUserMock.mockResolvedValue(verifiedDoctor);
    await expect(requireDoctor()).resolves.toEqual(verifiedDoctor);
  });
});

describe("requireDoctorAccount", () => {
  it("redirects to /login when there is no session", async () => {
    getCurrentUserMock.mockResolvedValue(null);
    await expect(requireDoctorAccount()).rejects.toThrow("REDIRECT:/login");
  });

  it("allows an unverified doctor through", async () => {
    const pending = { ...verifiedDoctor, verificationStatus: "pending" };
    getCurrentUserMock.mockResolvedValue(pending);
    await expect(requireDoctorAccount()).resolves.toEqual(pending);
  });

  it("redirects to /login for a non-doctor role even if verified", async () => {
    getCurrentUserMock.mockResolvedValue(admin);
    await expect(requireDoctorAccount()).rejects.toThrow("REDIRECT:/login");
  });
});
