/**
 * Single place where raw `process.env` is read and coerced.
 *
 * Everything downstream imports `env` and gets already-validated values, so a
 * typo'd or missing variable fails once at boot with a readable message
 * instead of surfacing as `undefined` three layers deep at request time.
 */

const NODE_ENV = process.env.NODE_ENV ?? "development";
const isProduction = NODE_ENV === "production";

/** Parses an integer env var, falling back when unset; throws when set to junk. */
function int(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`Environment variable ${name} must be a non-negative integer, got "${raw}".`);
  }
  return parsed;
}

/** Parses a boolean env var. Accepts true/false/1/0/yes/no, case-insensitive. */
function bool(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const normalized = raw.trim().toLowerCase();
  if (["true", "1", "yes", "on"].includes(normalized)) return true;
  if (["false", "0", "no", "off"].includes(normalized)) return false;
  throw new Error(`Environment variable ${name} must be a boolean, got "${raw}".`);
}

/** Splits a comma-separated list, dropping empties and surrounding whitespace. */
function list(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export const env = {
  nodeEnv: NODE_ENV,
  isProduction,
  port: int("PORT", 5050),

  mongoUri: process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/mediconect-landing",

  // A landing page whose "Request a demo" button 503s is worse than one that
  // stores the lead in memory and says so in the logs — but only in dev. In
  // production a silently-forgotten lead is a lost customer, so the fallback
  // is force-disabled there regardless of what the env file says.
  allowMemoryFallback: isProduction ? false : bool("ALLOW_MEMORY_FALLBACK", true),

  corsOrigins: list("CORS_ORIGIN", ["http://localhost:5173", "http://localhost:4173"]),

  /**
   * The MrDocly product's own origin, which owns the doctor database.
   *
   * The landing page's verified-doctor section reads from it through
   * `/api/doctors` on this server rather than from the browser, so this URL
   * is the single place a new deployment points at a different product
   * instance. Nothing in the client bundle knows it exists — which is the
   * point: a tenant swap is an env change and a restart, not a rebuild of
   * the SPA with a new `VITE_` constant baked in.
   *
   * Trailing slash stripped so `${base}/api/...` can't produce a double
   * slash, which some hosts 404 and others redirect.
   */
  appApiUrl: (process.env.MRDOCLY_APP_API_URL ?? "http://localhost:3000").replace(/\/+$/, ""),

  /**
   * How long to wait on the product API before giving up. Short on purpose:
   * this sits behind a visitor watching a loading skeleton on a marketing
   * page, and a 30-second hang is worse for them than a fast empty state.
   */
  appApiTimeoutMs: int("MRDOCLY_APP_API_TIMEOUT_MS", 6000),

  leadRateLimit: {
    windowMs: int("LEAD_RATE_LIMIT_WINDOW_MS", 15 * 60 * 1000),
    max: int("LEAD_RATE_LIMIT_MAX", 8),
  },
};
