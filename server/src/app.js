import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import { env } from "./config/env.js";
import { logger } from "./utils/logger.js";
import { healthRouter } from "./routes/health.routes.js";
import { leadsRouter } from "./routes/leads.routes.js";
import { specialtyRouter } from "./routes/specialty.routes.js";
import { doctorsRouter } from "./routes/doctors.routes.js";
import { errorHandler, notFound } from "./middleware/error-handler.js";

const here = dirname(fileURLToPath(import.meta.url));
const clientDist = resolve(here, "../../client/dist");

export function createApp() {
  const app = express();

  // Rate limiting keys on client IP. Behind a proxy (Render, Fly, nginx) every
  // request would otherwise share the proxy's address and one visitor could
  // exhaust the limit for everyone. `1` = trust exactly one hop, not `true` —
  // blanket trust lets a client spoof X-Forwarded-For and dodge the limit.
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(
    helmet({
      // The built SPA is same-origin and ships no inline scripts, but the
      // default CSP also blocks the Google Fonts stylesheet the page loads.
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
          // The product's origin is listed because doctor profile photos on
          // the verified-doctor section are served from there
          // (`photoUrl` on `GET /api/doctors`). Derived from the same env
          // var the proxy uses rather than written out again, so pointing
          // this deployment at another product instance can't leave the CSP
          // silently blocking that instance's images.
          imgSrc: ["'self'", "data:", env.appApiUrl],
          connectSrc: ["'self'"],
          frameAncestors: ["'none'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );

  app.use(compression());

  /**
   * CORS guards the API only.
   *
   * Applied globally it also intercepts the browser's own requests for the
   * built CSS and JS — those carry an `Origin` header on some browsers, and a
   * rejection there turns every asset into a 500. Cross-origin policy has
   * nothing to say about a page fetching its own bundle.
   *
   * The delegate form is used so same-origin requests can be recognised by
   * comparing `Origin` against the request's own host, rather than requiring
   * every deployment hostname to be listed in CORS_ORIGIN.
   */
  const corsMiddleware = cors((req, callback) => {
    const origin = req.headers.origin;
    const sameOrigin = origin && origin === `${req.protocol}://${req.headers.host}`;
    const allowed = !origin || sameOrigin || env.corsOrigins.includes(origin);

    callback(
      allowed ? null : new Error(`Origin ${origin} is not allowed by CORS.`),
      { origin: allowed, methods: ["GET", "POST", "OPTIONS"] },
    );
  });

  // 32kb is far more than the largest legitimate payload (a 1000-char message)
  // and small enough that a body-size attack is pointless.
  app.use("/api", corsMiddleware, express.json({ limit: "32kb" }));

  app.use("/api/health", healthRouter);
  app.use("/api/leads", leadsRouter);
  app.use("/api/specialty", specialtyRouter);
  app.use("/api/doctors", doctorsRouter);

  // Single-origin production deploy: serve the built client from this same
  // process. In dev the client runs on Vite and proxies /api here, so this
  // whole branch is inert until `npm run build` has produced a dist.
  if (existsSync(clientDist)) {
    app.use(
      express.static(clientDist, {
        // Vite fingerprints everything under /assets; index.html must not be
        // cached or a deploy leaves visitors on stale asset references.
        setHeaders(res, filePath) {
          if (filePath.endsWith("index.html")) {
            res.setHeader("Cache-Control", "no-cache");
          } else if (filePath.includes("assets")) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        },
      }),
    );
    app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(resolve(clientDist, "index.html")));
  } else {
    logger.warn(`No client build at ${clientDist} — API-only mode. Run "npm run build" to serve the site.`);
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
