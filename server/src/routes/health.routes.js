import { Router } from "express";
import { isDatabaseConnected } from "../config/db.js";
import { countLeads } from "../services/lead-store.js";
import { env } from "../config/env.js";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res, next) => {
  try {
    const database = isDatabaseConnected() ? "connected" : "unavailable";
    res.json({
      ok: true,
      service: "mediconect-landing-api",
      environment: env.nodeEnv,
      uptimeSeconds: Math.round(process.uptime()),
      database,
      // Degraded is a real state, not a failure — say so plainly instead of
      // reporting a green light while leads are going to memory.
      leadStore: database === "connected" ? "mongodb" : env.allowMemoryFallback ? "memory" : "down",
      leads: await countLeads(),
    });
  } catch (error) {
    next(error);
  }
});
