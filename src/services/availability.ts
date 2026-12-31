import type { ClientSession, Filter, ObjectId } from "mongodb";
import { bookings } from "../lib/db.js";
import { peakUse } from "../lib/rental.js";
import type { BookingDoc } from "../types.js";

/** Bookings that keep stock busy: paid ones, and unpaid ones still inside their payment window. */
export function holdsStock(): Filter<BookingDoc> {
  return {
    $or: [
      { status: { $in: ["confirmed", "ongoing"] } },
      { status: "pending", holdExpiresAt: { $gt: new Date() } },
    ],
  };
}

export async function freeQuantity(
  item: { _id: ObjectId; quantity: number },
  start: string,
  end: string,
  session?: ClientSession,
): Promise<number> {
  const taken = await bookings()
    .find(
      { equipmentId: item._id, startDate: { $lte: end }, endDate: { $gte: start }, ...holdsStock() },
      { projection: { startDate: 1, endDate: 1, quantity: 1 }, session },
    )
    .toArray();
  return Math.max(0, item.quantity - peakUse(taken, start, end));
}
