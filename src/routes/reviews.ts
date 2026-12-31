import { Router } from "express";
import { MongoServerError, ObjectId } from "mongodb";
import { z } from "zod";
import { bookings, reviews } from "../lib/db.js";
import { HttpError, toId } from "../lib/http.js";
import { verifyRenter, verifyToken } from "../middleware/auth.js";

export const reviewRoutes = Router();

reviewRoutes.get("/", async (_req, res) => {
  const items = await reviews()
    .aggregate([
      { $match: { rating: { $gte: 1 } } },
      { $sort: { isDemo: 1, createdAt: -1 } },
      { $limit: 8 },
      { $lookup: { from: "user", localField: "customerId", foreignField: "_id", as: "who" } },
      { $lookup: { from: "bookings", localField: "bookingId", foreignField: "_id", as: "booking" } },
      {
        $project: {
          rating: 1, comment: 1, isDemo: 1, createdAt: 1,
          customer: { name: { $first: "$who.name" }, image: { $first: "$who.image" } },
          equipment: { $first: "$booking.equipment.name" },
        },
      },
    ])
    .toArray();
  res.json(items);
});

const input = z.object({
  bookingId: z.string(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(10, "Please write at least 10 characters").max(500),
});

// A review needs a finished, paid rental, and each rental can have one.
reviewRoutes.post("/", verifyToken, verifyRenter, async (req, res) => {
  const { bookingId, rating, comment } = input.parse(req.body);
  const booking = await bookings().findOne({ _id: toId(bookingId), customerId: req.user!._id });
  if (!booking) throw new HttpError(404, "We could not find that booking.");
  if (booking.status !== "completed" || booking.paymentStatus !== "paid") {
    throw new HttpError(409, "You can write a review after the rental is completed.");
  }
  try {
    await reviews().insertOne({
      _id: new ObjectId(), bookingId: booking._id, equipmentId: booking.equipmentId,
      customerId: req.user!._id, rating, comment, createdAt: new Date(),
    });
  } catch (err) {
    if (err instanceof MongoServerError && err.code === 11000) {
      throw new HttpError(409, "You have already reviewed this rental.");
    }
    throw err;
  }
  res.status(201).json({ created: true });
});
