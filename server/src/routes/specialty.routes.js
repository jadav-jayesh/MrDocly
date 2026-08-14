import { Router } from "express";
import rateLimit from "express-rate-limit";
import { matchSpecialtyFromSymptoms, routableSpecialties } from "../services/symptom-routing.js";

export const specialtyRouter = Router();

// Generous — this fires as a visitor types in the demo box, so it must not
// trip on normal use, only on scripted hammering.
const matchLimiter = rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    ok: false,
    error: { code: "rate_limited", message: "Slow down a moment." },
  },
});

specialtyRouter.post("/match", matchLimiter, (req, res) => {
  const symptoms = typeof req.body?.symptoms === "string" ? req.body.symptoms.slice(0, 300) : "";
  const { specialty, matchedOn } = matchSpecialtyFromSymptoms(symptoms);

  res.json({
    ok: true,
    query: symptoms,
    specialty,
    matchedOn,
    // `null` is a legitimate outcome, not an error: the product shows every
    // doctor rather than guessing a specialty it can't justify.
    fallback: specialty === null ? "Shows all available doctors" : null,
    available: routableSpecialties,
  });
});
