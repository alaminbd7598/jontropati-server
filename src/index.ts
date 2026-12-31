import cron from "node-cron";
import { app } from "./app.js";
import { env } from "./lib/env.js";
import { updateRentalStatuses } from "./services/lifecycle.js";

// Vercel imports the app and runs it per request. Anywhere else, it runs as a normal server.
if (!process.env.VERCEL) {
  app.listen(env().PORT, () => console.log(`API ready on port ${env().PORT}`));
  cron.schedule("5 0 * * *", () => updateRentalStatuses().catch(console.error), { timezone: "Asia/Dhaka" });
}

export default app;
