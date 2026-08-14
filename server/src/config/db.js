import mongoose from "mongoose";
import { env } from "./env.js";
import { logger } from "../utils/logger.js";

/**
 * Mongo connection.
 *
 * `connect()` resolves either way — it never rejects. A landing page must
 * render and serve content whether or not a database happens to be up; only
 * the lead-capture path actually needs Mongo, and that path degrades
 * explicitly (see `lead-store.js`) rather than taking the whole process down.
 *
 * Returns true when connected, false when running degraded.
 */
export async function connectDatabase() {
  mongoose.set("strictQuery", true);

  mongoose.connection.on("disconnected", () => logger.warn("MongoDB disconnected"));
  mongoose.connection.on("reconnected", () => logger.info("MongoDB reconnected"));
  // Post-handshake errors arrive on this emitter, not the connect() promise.
  // Without a listener, Mongoose re-emits them as an uncaught 'error' event.
  mongoose.connection.on("error", (error) => logger.error("MongoDB error:", error.message));

  try {
    await mongoose.connect(env.mongoUri, {
      // Fail fast rather than hanging the boot for 30s when nothing is listening.
      serverSelectionTimeoutMS: 5_000,
      socketTimeoutMS: 20_000,
      maxPoolSize: 10,
    });
    logger.info(`MongoDB connected → ${redactUri(env.mongoUri)}`);
    return true;
  } catch (error) {
    logger.error(`MongoDB connection failed: ${error.message}`);
    if (!env.allowMemoryFallback) throw error;
    logger.warn(
      "Running with the in-memory lead store. Submissions survive only until this process restarts.",
    );
    return false;
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState === 0) return;
  await mongoose.disconnect();
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

/** Strips credentials so a URI is safe to print in logs. */
function redactUri(uri) {
  return uri.replace(/\/\/([^:@/]+)(:[^@/]*)?@/, "//$1:***@");
}
