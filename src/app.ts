import cors from "cors";
import express from "express";
import { db } from "./lib/db.js";
import { env } from "./lib/env.js";
import { errorHandler, notFound } from "./lib/http.js";
import { analyticsRoutes } from "./routes/analytics.js";
import { bookingRoutes } from "./routes/bookings.js";
import { equipmentRoutes } from "./routes/equipment.js";
import { favoriteRoutes } from "./routes/favorites.js";
import { jobRoutes } from "./routes/jobs.js";
import { paymentRoutes, webhookRoute } from "./routes/payments.js";
import { reviewRoutes } from "./routes/reviews.js";
import { userRoutes } from "./routes/users.js";

const app = express();
app.disable("x-powered-by");
app.use(
  cors({
    origin: (origin, done) => {
      const allowed = !origin || origin === env().CLIENT_URL || /^http:\/\/localhost:\d+$/.test(origin);
      done(null, allowed);
    },
  }),
);

app.use("/api/v1/payments/webhook", webhookRoute);
app.use(express.json({ limit: "100kb" }));

app.get("/", (_req, res) => {
  res.json({ name: "Jontropati API", status: "running", docs: "/api/v1/health" });
});
app.get("/api/v1/health", async (_req, res) => {
  await db().command({ ping: 1 });
  res.json({ status: "ok", database: "connected" });
});

app.use("/api/v1/equipment", equipmentRoutes);
app.use("/api/v1/favorites", favoriteRoutes);
app.use("/api/v1/bookings", bookingRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/reviews", reviewRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/analytics", analyticsRoutes);
app.use("/api/v1/jobs", jobRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
