import { Router } from "express";
import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import { validateLead } from "../utils/validate-lead.js";
import { saveLead, StorageUnavailableError } from "../services/lead-store.js";
import { logger } from "../utils/logger.js";

export const leadsRouter = Router();

const leadLimiter = rateLimit({
  windowMs: env.leadRateLimit.windowMs,
  limit: env.leadRateLimit.max,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    ok: false,
    error: {
      code: "rate_limited",
      message: "Too many requests from this network. Please try again shortly.",
    },
  },
});

leadsRouter.post("/", leadLimiter, async (req, res, next) => {
  const result = validateLead(req.body);

  if (!result.ok) {
    return res.status(422).json({
      ok: false,
      error: { code: "validation_failed", message: "Please check the highlighted fields." },
      fields: result.errors,
    });
  }

  try {
    const saved = await saveLead(result.value);
    logger.info(`Lead captured (${saved.storedIn}${saved.duplicate ? ", duplicate" : ""}): ${result.value.email}`);

    // A duplicate is a success from the visitor's point of view — they filled
    // the form and we have their details. Returning 4xx here would show an
    // error for a double click.
    return res.status(saved.duplicate ? 200 : 201).json({
      ok: true,
      id: saved.id,
      duplicate: saved.duplicate,
      persisted: saved.storedIn === "mongodb",
      message: "Thanks — we'll be in touch within one business day.",
    });
  } catch (error) {
    if (error instanceof StorageUnavailableError) {
      error.status = 503;
      error.code = "storage_unavailable";
      error.message = "We couldn't record your request right now. Please try again in a minute.";
    }
    return next(error);
  }
});
