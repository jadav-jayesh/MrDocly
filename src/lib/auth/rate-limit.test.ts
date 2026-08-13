import { describe, expect, it, vi, beforeEach } from "vitest";

const countMock = vi.fn();
const createMock = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    loginAttempt: {
      count: countMock,
      create: createMock,
    },
  },
}));

const { checkLoginRateLimit, recordLoginAttempt } = await import("@/lib/auth/rate-limit");

beforeEach(() => {
  countMock.mockReset();
  createMock.mockReset();
});

describe("checkLoginRateLimit", () => {
  it("allows the attempt when both counters are under their limits", async () => {
    countMock.mockResolvedValueOnce(0).mockResolvedValueOnce(0);
    const result = await checkLoginRateLimit("doc@example.com", "1.2.3.4");
    expect(result).toEqual({ allowed: true });
  });

  it("blocks on the IP counter once it hits the IP threshold, regardless of the email counter", async () => {
    countMock.mockResolvedValueOnce(20).mockResolvedValueOnce(0);
    const result = await checkLoginRateLimit("doc@example.com", "1.2.3.4");
    expect(result).toEqual({ allowed: false, reason: "ip" });
  });

  it("blocks on the email counter once it hits the email threshold, even with a clean IP", async () => {
    countMock.mockResolvedValueOnce(0).mockResolvedValueOnce(8);
    const result = await checkLoginRateLimit("doc@example.com", "1.2.3.4");
    expect(result).toEqual({ allowed: false, reason: "email" });
  });

  it("lowercases the email before querying, so case can't be used to dodge the limit", async () => {
    countMock.mockResolvedValueOnce(0).mockResolvedValueOnce(0);
    await checkLoginRateLimit("Doc@Example.COM", "1.2.3.4");
    expect(countMock.mock.calls[1]?.[0]).toMatchObject({
      where: expect.objectContaining({ email: "doc@example.com" }),
    });
  });
});

describe("recordLoginAttempt", () => {
  it("stores the lowercased email, ip, and outcome", async () => {
    await recordLoginAttempt("Doc@Example.COM", "1.2.3.4", false);
    expect(createMock).toHaveBeenCalledWith({
      data: { email: "doc@example.com", ipAddress: "1.2.3.4", success: false },
    });
  });
});
