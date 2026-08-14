import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

export function notFound(req, res) {
  res.status(404).json({
    ok: false,
    error: { code: "not_found", message: `No route for ${req.method} ${req.originalUrl}` },
  });
}

/* eslint-disable-next-line no-unused-vars -- Express identifies error handlers by arity; `next` must stay. */
export function errorHandler(error, req, res, next) {
  const status = Number.isInteger(error.status) ? error.status : 500;

  if (status >= 500) logger.error(`${req.method} ${req.originalUrl} —`, error.stack ?? error.message);
  else logger.warn(`${req.method} ${req.originalUrl} — ${error.message}`);

  res.status(status).json({
    ok: false,
    error: {
      code: error.code ?? (status >= 500 ? "internal_error" : "request_error"),
      // A 5xx message can carry connection strings or stack fragments — never
      // let it reach a browser in production.
      message:
        status >= 500 && env.isProduction
          ? "Something went wrong on our side. Please try again."
          : error.message,
    },
  });
}
