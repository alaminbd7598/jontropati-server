import { Router } from "express";
import { ObjectId, type Document } from "mongodb";
import { z } from "zod";
import { bookings, equipment, mongo } from "../lib/db.js";
import { HttpError, pageOf, toId } from "../lib/http.js";
import { addDays, isDate, quote, today } from "../lib/rental.js";
import { verifyAdmin, verifyOwner, verifyRenter, verifyToken } from "../middleware/auth.js";
import { freeQuantity } from "../services/availability.js";
import { HOLD_MINUTES, openCheckout, refundBooking, releaseHold, stripe } from "../services/checkout.js";
import { refreshStatuses } from "../services/lifecycle.js";
import { BOOKING_STATUSES, type BookingDoc } from "../types.js";

export const bookingRoutes = Router();
bookingRoutes.use(verifyToken);

/** Stripe's largest single charge in BDT is a little under one million. */
const MAX_AMOUNT = 900_000;
/** Stripe refuses charges worth less than about half a US dollar. */
const MIN_AMOUNT = 80;

const input = z
  .object({
    equipmentId: z.string(),
    startDate: z.string().refine(isDate, "Please choose a start date"),
    endDate: z.string().refine(isDate, "Please choose an end date"),
    quantity: z.coerce.number().int().min(1).max(1000),
    phone: z.string().trim().regex(/^\+?[\d\s-]{7,18}$/, "Please enter a valid contact number"),
    address: z.string().trim().min(5, "Please enter the full delivery address").max(300),
    notes: z.string().trim().max(1000).default(""),
  })
  .refine((v) => v.startDate >= today(), { path: ["startDate"], message: "The start date has already passed" })
  .refine((v) => v.endDate >= v.startDate, { path: ["endDate"], message: "The end date is before the start date" })
  .refine((v) => v.endDate <= addDays(v.startDate, 364), { path: ["endDate"], message: "A rental can last one year at most" })
  .refine((v) => v.startDate <= addDays(today(), 365), { path: ["startDate"], message: "Please choose a date within one year" });

// Holds the stock, then sends the customer to Stripe. The payment turns the hold into a confirmed booking.
bookingRoutes.post("/", verifyRenter, async (req, res) => {
  const data = input.parse(req.body);
  const equipmentId = toId(data.equipmentId);
  const user = req.user!;
  stripe(); // Stops here if payments are not set up, before any stock is held.

  const booking = await mongo().withSession((session) =>
    session.withTransaction(async () => {
      const item = await equipment().findOneAndUpdate(
        { _id: equipmentId, status: "approved" },
        { $inc: { bookingLock: 1 } },
        { session },
      );
      if (!item) throw new HttpError(404, "This equipment is not available.");
      const free = await freeQuantity(item, data.startDate, data.endDate, session);
      if (free < data.quantity) {
        throw new HttpError(
          409,
          free ? `Only ${free} available for these dates.` : "Fully booked for these dates. Please try other dates.",
        );
      }
      const price = quote(item.price, item.rentalType, data.startDate, data.endDate, data.quantity);
      if (price.amount > MAX_AMOUNT) {
        throw new HttpError(400, "This total is too high for one card payment. Please choose fewer days or pieces.");
      }
      if (price.amount < MIN_AMOUNT) {
        throw new HttpError(400, `The smallest card payment is ৳${MIN_AMOUNT}. Please choose more days or pieces.`);
      }
      const now = new Date();
      const doc: BookingDoc = {
        _id: new ObjectId(),
        equipmentId,
        ownerId: item.ownerId,
        customerId: user._id,
        equipment: {
          name: item.name, image: item.image, category: item.category,
          price: item.price, rentalType: item.rentalType,
        },
        startDate: data.startDate,
        endDate: data.endDate,
        ...price,
        quantity: data.quantity,
        phone: data.phone,
        address: data.address,
        notes: data.notes,
        paymentStatus: "unpaid",
        status: "pending",
        holdExpiresAt: new Date(now.getTime() + HOLD_MINUTES * 60_000),
        createdAt: now,
        updatedAt: now,
      };
      await bookings().insertOne(doc, { session });
      return doc;
    }),
  );

  try {
    const checkout = await openCheckout(booking, user.email);
    await bookings().updateOne(
      { _id: booking._id },
      { $set: { stripeSessionId: checkout.id, checkoutUrl: checkout.url } },
    );
    res.status(201).json({ bookingId: booking._id, checkoutUrl: checkout.url });
  } catch (err) {
    await bookings().deleteOne({ _id: booking._id, paymentStatus: "unpaid" });
    console.error("Checkout could not be opened", err);
    throw new HttpError(502, "The payment page could not be opened. Nothing was booked. Please try again.");
  }
});

const person = (field: string, as: string) => [
  { $lookup: { from: "user", localField: field, foreignField: "_id", as } },
  { $set: { [as]: { $first: `$${as}` } } },
];

async function list(match: Document, query: Record<string, unknown>, people: Document[]) {
  await refreshStatuses();
  const { page, limit, skip } = pageOf(query, 8);
  const status = z.enum(BOOKING_STATUSES).optional().catch(undefined).parse(query.status);
  const filter = status ? { ...match, status } : match;
  const [items, total] = await Promise.all([
    bookings()
      .aggregate([
        { $match: filter },
        { $sort: { createdAt: -1, _id: -1 } },
        { $skip: skip },
        { $limit: limit },
        { $lookup: { from: "reviews", localField: "_id", foreignField: "bookingId", as: "review" } },
        ...people,
        {
          $project: {
            equipmentId: 1, equipment: 1, startDate: 1, endDate: 1, days: 1, units: 1, quantity: 1, amount: 1,
            phone: 1, address: 1, notes: 1, paymentStatus: 1, status: 1, createdAt: 1, checkoutUrl: 1,
            reviewed: { $gt: [{ $size: "$review" }, 0] },
            customer: { name: 1, email: 1, image: 1 },
            owner: { name: 1, email: 1, image: 1 },
          },
        },
      ])
      .toArray(),
    bookings().countDocuments(filter),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
}

bookingRoutes.get("/mine", verifyRenter, async (req, res) => {
  res.json(await list({ customerId: req.user!._id }, req.query, []));
});

/** Only the customer may open the payment link. */
const withoutLink = (result: Awaited<ReturnType<typeof list>>) => ({
  ...result,
  items: result.items.map(({ checkoutUrl: _link, ...rest }) => rest),
});

bookingRoutes.get("/owner", verifyOwner, async (req, res) => {
  res.json(withoutLink(await list({ ownerId: req.user!._id }, req.query, person("customerId", "customer"))));
});

bookingRoutes.get("/all", verifyAdmin, async (req, res) => {
  const people = [...person("customerId", "customer"), ...person("ownerId", "owner")];
  res.json(withoutLink(await list({}, req.query, people)));
});

bookingRoutes.post("/:id/cancel", verifyRenter, async (req, res) => {
  const booking = await bookings().findOne({ _id: toId(req.params.id), customerId: req.user!._id });
  if (!booking) throw new HttpError(404, "We could not find that booking.");
  if (booking.status !== "pending") throw new HttpError(409, "Only an unpaid booking can be cancelled here.");
  const outcome = await releaseHold(booking);
  if (outcome === "paid") throw new HttpError(409, "This booking has just been paid, so it is confirmed.");
  res.json({ status: "cancelled" });
});

/** What an admin may do next from each status. */
const NEXT: Record<string, string[]> = {
  pending: ["cancelled"],
  confirmed: ["ongoing", "completed", "cancelled"],
  ongoing: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

bookingRoutes.patch("/:id/status", verifyAdmin, async (req, res) => {
  const { status } = z.object({ status: z.enum(["ongoing", "completed", "cancelled"]) }).parse(req.body);
  const booking = await bookings().findOne({ _id: toId(req.params.id) });
  if (!booking) throw new HttpError(404, "We could not find that booking.");
  if (!NEXT[booking.status]?.includes(status)) {
    throw new HttpError(409, `A ${booking.status} booking can't be changed to ${status}.`);
  }
  if (booking.status === "pending") {
    const outcome = await releaseHold(booking);
    if (outcome === "paid") throw new HttpError(409, "This booking has just been paid, so it is confirmed.");
    res.json({ status: "cancelled" });
    return;
  }
  const refund = status === "cancelled" && booking.paymentStatus === "paid";
  if (refund) await refundBooking(booking);
  await bookings().updateOne(
    { _id: booking._id },
    { $set: { status, ...(refund && { paymentStatus: "refunded" as const }), updatedAt: new Date() } },
  );
  res.json({ status });
});
