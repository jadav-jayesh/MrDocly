import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword, getDummyHash } from "@/lib/auth/password";

describe("password hashing", () => {
  it("round-trips a correct password", async () => {
    const hash = await hashPassword("Sup3rSecret!");
    await expect(verifyPassword(hash, "Sup3rSecret!")).resolves.toBe(true);
  });

  it("rejects an incorrect password", async () => {
    const hash = await hashPassword("Sup3rSecret!");
    await expect(verifyPassword(hash, "wrong-password")).resolves.toBe(false);
  });

  it("salts each hash differently for the same input", async () => {
    const [a, b] = await Promise.all([hashPassword("same-input"), hashPassword("same-input")]);
    expect(a).not.toBe(b);
  });

  it("produces an argon2id hash", async () => {
    const hash = await hashPassword("whatever");
    expect(hash.startsWith("$argon2id$")).toBe(true);
  });

  it("dummy hash is stable across calls (memoized) and verifies against its own known plaintext", async () => {
    const [a, b] = await Promise.all([getDummyHash(), getDummyHash()]);
    expect(a).toBe(b);
    await expect(verifyPassword(a, "not-a-real-password-just-for-timing-parity")).resolves.toBe(true);
  });
});
