import { Router } from "express";
import { ObjectId, type Document } from "mongodb";
import { z } from "zod";
import { bookings, equipment, favorites, reviews, users } from "../lib/db.js";
import { HttpError, pageOf, toId } from "../lib/http.js";
import { addDays, isDate, today } from "../lib/rental.js";
import { verifyAdmin, verifyOwner, verifyToken } from "../middleware/auth.js";
import { freeQuantity, holdsStock } from "../services/availability.js";
import { CATEGORIES, CONDITIONS, EQUIPMENT_STATUSES, RENTAL_TYPES, type EquipmentDoc } from "../types.js";

export const equipmentRoutes = Router();

const input = z.object({
  name: z.string().trim().min(3).max(100),
  description: z.string().trim().min(20, "Please write at least 20 characters").max(3000),
  category: z.enum(CATEGORIES),
  location: z.string().trim().min(2).max(100),
  price: z.coerce.number().min(1).max(500_000),
  rentalType: z.enum(RENTAL_TYPES),
  quantity: z.coerce.number().int().min(1).max(1000),
  condition: z.enum(CONDITIONS),
  brand: z.string().trim().min(1).max(60),
  model: z.string().trim().min(1).max(60),
  image: z.url({ protocol: /^https$/, message: "Please add an image" }).max(1000),
  terms: z.string().trim().min(10, "Please write at least 10 characters").max(3000),
});

/** Adds `freeNow`: how many pieces nobody is using today. */
function withFreeNow(): Document[] {
  const date = today();
  return [
    {
      $lookup: {
        from: "bookings",
        let: { id: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ["$equipmentId", "$$id"] },
              startDate: { $lte: date },
              endDate: { $gte: date },
              ...holdsStock(),
            },
          },
          { $group: { _id: null, used: { $sum: "$quantity" } } },
        ],
        as: "busy",
      },
    },
    {
      $set: {
        freeNow: { $max: [0, { $subtract: ["$quantity", { $ifNull: [{ $first: "$busy.used" }, 0] }] }] },
      },
    },
  ];
}

const cardFields = {
  name: 1, category: 1, location: 1, price: 1, rentalType: 1, quantity: 1,
  image: 1, status: 1, freeNow: 1, createdAt: 1,
};

const listQuery = z.object({
  search: z.string().trim().max(100).optional().catch(undefined),
  category: z.enum(CATEGORIES).optional().catch(undefined),
  rentalType: z.enum(RENTAL_TYPES).optional().catch(undefined),
  minPrice: z.coerce.number().positive().optional().catch(undefined),
  maxPrice: z.coerce.number().positive().optional().catch(undefined),
  availability: z.enum(["available", "unavailable"]).optional().catch(undefined),
  sort: z.enum(["recent", "price-asc", "price-desc"]).catch("recent"),
});

const SORTS = {
  recent: { createdAt: -1, _id: -1 },
  "price-asc": { price: 1, _id: -1 },
  "price-desc": { price: -1, _id: -1 },
} as const;

// Public: search, filter, sort and page through approved equipment, all in the database.
equipmentRoutes.get("/", async (req, res) => {
  const q = listQuery.parse(req.query);
  const { page, limit, skip } = pageOf(req.query, 9);
  const match: Document = { status: "approved" };
  if (q.search) {
    const text = { $regex: q.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    match.$or = [{ name: text }, { location: text }, { category: text }];
  }
  if (q.category) match.category = q.category;
  if (q.rentalType) match.rentalType = q.rentalType;
  if (q.minPrice || q.maxPrice) {
    match.price = { ...(q.minPrice && { $gte: q.minPrice }), ...(q.maxPrice && { $lte: q.maxPrice }) };
  }
  const availability = q.availability
    ? [{ $match: { freeNow: q.availability === "available" ? { $gt: 0 } : 0 } }]
    : [];

  const [result] = await equipment()
    .aggregate<{ items: Document[]; count: { n: number }[] }>([
      { $match: match },
      ...withFreeNow(),
      ...availability,
      {
        $facet: {
          items: [{ $sort: SORTS[q.sort] }, { $skip: skip }, { $limit: limit }, { $project: cardFields }],
          count: [{ $count: "n" }],
        },
      },
    ])
    .toArray();
  const total = result?.count[0]?.n ?? 0;
  res.json({ items: result?.items ?? [], total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

// Public: the six items on the home page. The most rented come first.
equipmentRoutes.get("/featured", async (_req, res) => {
  const items = await equipment()
    .aggregate([
      { $match: { status: "approved" } },
      {
        $lookup: {
          from: "bookings", localField: "_id", foreignField: "equipmentId",
          pipeline: [{ $match: { paymentStatus: "paid" } }, { $count: "n" }], as: "rented",
        },
      },
      { $set: { timesRented: { $ifNull: [{ $first: "$rented.n" }, 0] } } },
      { $sort: { timesRented: -1, createdAt: -1 } },
      { $limit: 6 },
      ...withFreeNow(),
      { $project: { ...cardFields, timesRented: 1 } },
    ])
    .toArray();
  res.json(items);
});

equipmentRoutes.get("/categories", async (_req, res) => {
  const rows = await equipment()
    .aggregate<{ _id: string; count: number }>([
      { $match: { status: "approved" } },
      { $group: { _id: "$category", count: { $sum: 1 } } },
    ])
    .toArray();
  res.json(CATEGORIES.map((name) => ({ name, count: rows.find((r) => r._id === name)?.count ?? 0 })));
});

equipmentRoutes.get("/mine", verifyToken, verifyOwner, async (req, res) => {
  const items = await equipment()
    .find({ ownerId: req.user!._id }, { projection: { bookingLock: 0 } })
    .sort({ createdAt: -1 })
    .toArray();
  res.json(items);
});

equipmentRoutes.get("/all", verifyToken, verifyAdmin, async (req, res) => {
  const status = z.enum(EQUIPMENT_STATUSES).optional().catch(undefined).parse(req.query.status);
  const { page, limit, skip } = pageOf(req.query, 10);
  const match = status ? { status } : {};
  const [items, total] = await Promise.all([
    equipment()
      .aggregate([
        { $match: match },
        { $sort: { createdAt: -1, _id: -1 } },
        { $skip: skip },
        { $limit: limit },
        { $lookup: { from: "user", localField: "ownerId", foreignField: "_id", as: "owner" } },
        { $set: { owner: { $first: "$owner" } } },
        { $project: { bookingLock: 0, "owner.phone": 0, "owner.address": 0 } },
      ])
      .toArray(),
    equipment().countDocuments(match),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

equipmentRoutes.get("/:id", verifyToken, async (req, res) => {
  const user = req.user!;
  const item = await equipment().findOne({ _id: toId(req.params.id) }, { projection: { bookingLock: 0 } });
  const mayPreview = user.role === "admin" || item?.ownerId.equals(user._id);
  if (!item || (item.status !== "approved" && !mayPreview)) {
    throw new HttpError(404, "This equipment is not available.");
  }
  const date = today();
  const [owner, freeNow, listed, favorite, feedback] = await Promise.all([
    users().findOne(
      { _id: item.ownerId },
      { projection: { name: 1, email: 1, image: 1, phone: 1, createdAt: 1 } },
    ),
    freeQuantity(item, date, date),
    equipment().countDocuments({ ownerId: item.ownerId, status: "approved" }),
    favorites().findOne({ userId: user._id, equipmentId: item._id }),
    reviews()
      .aggregate([
        { $match: { equipmentId: item._id } },
        { $sort: { createdAt: -1 } },
        { $limit: 10 },
        { $lookup: { from: "user", localField: "customerId", foreignField: "_id", as: "customer" } },
        { $project: { rating: 1, comment: 1, isDemo: 1, createdAt: 1, customer: { $first: "$customer.name" } } },
      ])
      .toArray(),
  ]);
  res.json({
    ...item, freeNow, isFavorite: Boolean(favorite), reviews: feedback,
    owner: owner ? { ...owner, listed } : null,
  });
});

const periodQuery = z.object({
  start: z.string().refine(isDate, "Please choose a start date"),
  end: z.string().refine(isDate, "Please choose an end date"),
});

equipmentRoutes.get("/:id/availability", verifyToken, async (req, res) => {
  const { start, end } = periodQuery.parse(req.query);
  if (end < start || end > addDays(start, 365)) throw new HttpError(400, "Please choose a valid rental period.");
  const item = await equipment().findOne({ _id: toId(req.params.id), status: "approved" });
  if (!item) throw new HttpError(404, "This equipment is not available.");
  res.json({ free: await freeQuantity(item, start, end) });
});

equipmentRoutes.post("/", verifyToken, verifyOwner, async (req, res) => {
  const now = new Date();
  const doc: EquipmentDoc = {
    _id: new ObjectId(), ...input.parse(req.body),
    status: "pending", ownerId: req.user!._id, createdAt: now, updatedAt: now,
  };
  await equipment().insertOne(doc);
  res.status(201).json(doc);
});

/** Owners reach their own items only. Admins reach all of them. */
async function editable(req: Express.Request & { params: Record<string, unknown> }) {
  const user = req.user!;
  const item = await equipment().findOne({ _id: toId(req.params.id) });
  if (!item || (user.role !== "admin" && !(user.role === "owner" && item.ownerId.equals(user._id)))) {
    throw new HttpError(404, "We could not find that equipment.");
  }
  return item;
}

equipmentRoutes.put("/:id", verifyToken, async (req, res) => {
  const item = await editable(req);
  const data = input.parse(req.body);
  // An owner's edit is checked again before the public sees it.
  const status = req.user!.role === "admin" ? item.status : "pending";
  await equipment().updateOne({ _id: item._id }, { $set: { ...data, status, updatedAt: new Date() } });
  res.json({ status });
});

equipmentRoutes.patch("/:id/status", verifyToken, verifyAdmin, async (req, res) => {
  const { status } = z.object({ status: z.enum(["approved", "rejected"]) }).parse(req.body);
  const result = await equipment().updateOne(
    { _id: toId(req.params.id) },
    { $set: { status, updatedAt: new Date() } },
  );
  if (!result.matchedCount) throw new HttpError(404, "We could not find that equipment.");
  res.json({ status });
});

equipmentRoutes.delete("/:id", verifyToken, async (req, res) => {
  const item = await editable(req);
  const busy = await bookings().countDocuments({ equipmentId: item._id, ...holdsStock() });
  if (busy) throw new HttpError(409, "This equipment has active bookings, so it can't be deleted yet.");
  await equipment().deleteOne({ _id: item._id });
  await favorites().deleteMany({ equipmentId: item._id });
  res.json({ deleted: true });
});
