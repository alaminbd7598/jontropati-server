import cron from "node-cron";
import app from "./app.js";
import { env } from "./lib/env.js";
import { updateRentalStatuses } from "./services/lifecycle.js";

// Starts a normal server. Vercel does not use this file: it runs the app from app.ts for each request.
app.listen(env().PORT, () => console.log(`API ready on port ${env().PORT}`));
cron.schedule("5 0 * * *", () => updateRentalStatuses().catch(console.error), { timezone: "Asia/Dhaka" });
