import { Router } from "express";
import { env } from "../lib/env.js";
import { HttpError } from "../lib/http.js";
import { updateRentalStatuses } from "../services/lifecycle.js";

export const jobRoutes = Router();

// Vercel calls this once a day. On a normal server, node-cron does the same work.
jobRoutes.get("/rental-status", async (req, res) => {
  const secret = env().CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) throw new HttpError(401, "Not allowed.");
  res.json(await updateRentalStatuses());
});
