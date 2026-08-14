import { Router } from "express";
import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

/**
 * GET /api/doctors — the verified-doctor listing, proxied from the MrDocly
 * product's public API (`GET /api/public/doctors`).
 *
 * A proxy rather than a direct browser → product call, for three reasons
 * that all matter more than the extra hop:
 *
 * 1. The product's URL stays server-side. `MRDOCLY_APP_API_URL` is read
 *    here, at runtime; the client bundle has no idea what it is. Pointing
 *    this landing page at a different product deployment is an env change
 *    and a restart, where a `VITE_`-prefixed constant would be compiled into
 *    the JS and need a rebuild per tenant.
 * 2. No cross-origin request happens in the visitor's browser at all, so the
 *    section can't break because of a CORS allowlist someone forgot to
 *    update on the other side — and the page's own strict CSP
 *    (`connect-src 'self'`) needs no exception.
 * 3. It gives one place to cache. A marketing page's doctor list changes
 *    when an admin verifies someone, i.e. rarely; without this, every
 *    visitor's page load would be a database query on the product.
 *
 * Response mirrors the upstream contract so the client has one shape to
 * handle:
 *   200 { ok: true, count, specialties: string[], doctors: [...], stale?: true }
 *   502 { ok: false, error: { code: "app_unreachable", message } }
 */

export const doctorsRouter = Router();

/** How long a successful response is served without re-asking the product. */
const FRESH_MS = 60_000;

/**
 * How long a cached response may still be served *after* it goes stale, but
 * only when the product API is down. A doctor list a few minutes old is a
 * far better answer than an error state — the underlying data changes on the
 * order of days.
 */
const STALE_IF_ERROR_MS = 5 * 60_000;

const MAX_LIMIT = 48;

/**
 * Single-process memo. Deliberately not Redis: the cached payload is a
 * public doctor list of a few dozen rows, losing it on restart costs one
 * upstream request, and this server has no other shared-state dependency to
 * justify adding one.
 */
const cache = new Map();

const listLimiter = rateLimit({
  windowMs: 60_000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    ok: false,
    error: { code: "rate_limited", message: "Slow down a moment." },
  },
});

/** Builds the upstream URL, passing through only parameters we understand. */
function upstreamUrl(query) {
  const url = new URL(`${env.appApiUrl}/api/public/doctors`);

  const specialty = typeof query.specialty === "string" ? query.specialty.trim().slice(0, 64) : "";
  if (specialty && specialty !== "all") url.searchParams.set("specialty", specialty);

  const limit = Number.parseInt(query.limit, 10);
  if (Number.isFinite(limit) && limit > 0) {
    url.searchParams.set("limit", String(Math.min(limit, MAX_LIMIT)));
  }

  return url;
}

doctorsRouter.get("/", listLimiter, async (req, res) => {
  const url = upstreamUrl(req.query);
  const key = url.toString();
  const cached = cache.get(key);
  const now = Date.now();

  if (cached && now - cached.at < FRESH_MS) {
    res.set("Cache-Control", "public, max-age=60");
    return res.json(cached.payload);
  }

  try {
    // `AbortSignal.timeout` rather than a manual controller + setTimeout: it
    // needs no clearTimeout on the success path, so it can't leak a pending
    // timer per request under load.
    const response = await fetch(key, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(env.appApiTimeoutMs),
    });

    if (!response.ok) throw new Error(`Product API responded ${response.status}`);

    const payload = await response.json();
    // Shape-check before caching. A misconfigured MRDOCLY_APP_API_URL that
    // points at some other service would otherwise return a 200 of the wrong
    // shape and be cached as a valid doctor list.
    if (!payload?.ok || !Array.isArray(payload.doctors)) {
      throw new Error("Product API returned an unexpected payload shape");
    }

    cache.set(key, { at: now, payload });
    res.set("Cache-Control", "public, max-age=60");
    return res.json(payload);
  } catch (error) {
    // Not `next(error)`: the product API being unreachable is not this
    // server erroring, and it must not surface as a 500 page or a stack
    // trace. Logged at warn so an actual outage is still visible in ops.
    logger.warn(`Doctor listing unavailable from ${env.appApiUrl}: ${error.message}`);

    if (cached && now - cached.at < FRESH_MS + STALE_IF_ERROR_MS) {
      res.set("Cache-Control", "no-store");
      return res.json({ ...cached.payload, stale: true });
    }

    return res.status(502).json({
      ok: false,
      error: {
        code: "app_unreachable",
        message: "Doctor listings are temporarily unavailable.",
      },
    });
  }
});
