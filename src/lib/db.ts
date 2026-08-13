import "server-only";
import { PrismaClient } from "@prisma/client";

/**
 * One client per process, cached on `globalThis` in dev — Next.js hot-
 * reloads modules on every save, and without this a `PrismaClient` (which
 * opens its own connection pool) gets re-instantiated on every edit until
 * SQLite runs out of file handles. Production doesn't hot-reload, so the
 * cache is a no-op there.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
