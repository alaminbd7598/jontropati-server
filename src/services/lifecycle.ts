import { bookings } from "../lib/db.js";
import { today } from "../lib/rental.js";
import { releaseHold } from "./checkout.js";

/** Moves bookings along: unpaid holds end, rentals start on their first day and finish after their last. */
export async function updateRentalStatuses() {
  const date = today();
  const now = new Date();
  const lapsed = await bookings()
    .find({ status: "pending", holdExpiresAt: { $lte: now } })
    .limit(20)
    .toArray();
  const results = await Promise.allSettled(lapsed.map(releaseHold));
  for (const r of results) if (r.status === "rejected") console.error("Could not release a hold", r.reason);

  const completed = await bookings().updateMany(
    { status: { $in: ["confirmed", "ongoing"] }, endDate: { $lt: date } },
    { $set: { status: "completed", updatedAt: now } },
  );
  const started = await bookings().updateMany(
    { status: "confirmed", startDate: { $lte: date }, endDate: { $gte: date } },
    { $set: { status: "ongoing", updatedAt: now } },
  );
  return { released: lapsed.length, completed: completed.modifiedCount, started: started.modifiedCount };
}

let lastRun = 0;
/** Serverless hosts can sleep between scheduled runs, so booking pages also bring statuses up to date. */
export async function refreshStatuses() {
  if (Date.now() - lastRun < 60_000) return;
  lastRun = Date.now();
  await updateRentalStatuses().catch((err) => console.error("Status update failed", err));
}
