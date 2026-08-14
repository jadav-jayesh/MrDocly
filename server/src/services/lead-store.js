import { Lead } from "../models/Lead.js";
import { isDatabaseConnected } from "../config/db.js";
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

/**
 * Lead persistence with an explicit degraded mode.
 *
 * Mongo is the real store. When it is unreachable and the fallback is enabled
 * (development only — see `env.js`), leads go to an in-process array so the
 * page can still be demoed end to end. Callers get `storedIn` back so the
 * response can be honest about which one happened.
 */

/** @type {Array<object>} */
const memoryLeads = [];
const MEMORY_CAP = 500;

/** Duplicate window: the same address submitting twice inside this is one lead. */
const DEDUPE_WINDOW_MS = 10 * 60 * 1000;

export class StorageUnavailableError extends Error {
  constructor() {
    super("Lead storage is unavailable.");
    this.name = "StorageUnavailableError";
  }
}

/**
 * @param {object} lead validated lead payload
 * @returns {Promise<{ id: string, duplicate: boolean, storedIn: "mongodb" | "memory" }>}
 */
export async function saveLead(lead) {
  if (isDatabaseConnected()) {
    const since = new Date(Date.now() - DEDUPE_WINDOW_MS);
    // Double-clicking "Request a demo" should not create two rows, and neither
    // should a retry after a flaky network. Same address inside the window ==
    // same lead; the newer message content is dropped rather than merged,
    // because a second submission is nearly always the identical form resent.
    const recent = await Lead.findOne({ email: lead.email, createdAt: { $gte: since } })
      .select("_id")
      .lean();
    if (recent) {
      return { id: String(recent._id), duplicate: true, storedIn: "mongodb" };
    }

    const created = await Lead.create(lead);
    return { id: String(created._id), duplicate: false, storedIn: "mongodb" };
  }

  if (!env.allowMemoryFallback) throw new StorageUnavailableError();

  const cutoff = Date.now() - DEDUPE_WINDOW_MS;
  const existing = memoryLeads.find(
    (item) => item.email === lead.email && item.createdAt.getTime() >= cutoff,
  );
  if (existing) return { id: existing.id, duplicate: true, storedIn: "memory" };

  const record = {
    ...lead,
    id: `mem_${Date.now().toString(36)}_${memoryLeads.length}`,
    status: "new",
    createdAt: new Date(),
  };
  memoryLeads.push(record);
  // Unbounded growth in a long-running dev server is a slow leak, not a
  // feature — keep only the most recent entries.
  if (memoryLeads.length > MEMORY_CAP) memoryLeads.splice(0, memoryLeads.length - MEMORY_CAP);

  logger.warn(`Lead stored in memory (Mongo unavailable): ${record.email}`);
  return { id: record.id, duplicate: false, storedIn: "memory" };
}

/** Count of leads currently held, used by the health endpoint. */
export async function countLeads() {
  if (isDatabaseConnected()) return Lead.estimatedDocumentCount();
  return memoryLeads.length;
}
