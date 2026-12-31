import { Router } from "express";
import type { Document } from "mongodb";
import { z } from "zod";
import { bookings, db, equipment, favorites, users } from "../lib/db.js";
import { HttpError, pageOf, toId } from "../lib/http.js";
import { verifyAdmin, verifyToken } from "../middleware/auth.js";
import { ROLES } from "../types.js";

export const userRoutes = Router();
userRoutes.use(verifyToken);

const publicFields = {
  name: 1, email: 1, image: 1, role: 1, phone: 1, address: 1, blocked: 1, createdAt: 1,
} as const;

userRoutes.get("/me", (req, res) => {
  const { _id, name, email, image, role, phone, address, createdAt } = req.user!;
  res.json({ _id, name, email, image, role, phone, address, createdAt });
});

userRoutes.patch("/me", async (req, res) => {
  const data = z
    .object({
      name: z.string().trim().min(2).max(80),
      image: z.union([z.literal(""), z.url({ protocol: /^https$/, message: "Please use an https image link" })]),
      phone: z.union([z.literal(""), z.string().trim().regex(/^\+?[\d\s-]{7,18}$/, "Please enter a valid phone number")]),
      address: z.string().trim().max(300),
    })
    .parse(req.body);
  await users().updateOne({ _id: req.user!._id }, { $set: { ...data, updatedAt: new Date() } });
  res.json({ updated: true });
});

userRoutes.get("/", verifyAdmin, async (req, res) => {
  const { page, limit, skip } = pageOf(req.query, 10);
  const match: Document = {};
  const search = String(req.query.search ?? "").trim().slice(0, 100);
  if (search) {
    const text = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    match.$or = [{ name: text }, { email: text }];
  }
  const role = z.enum(ROLES).optional().catch(undefined).parse(req.query.role);
  if (role) match.role = role;
  const [items, total] = await Promise.all([
    users().find(match, { projection: publicFields }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).toArray(),
    users().countDocuments(match),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

async function otherUser(req: Express.Request & { params: Record<string, unknown> }) {
  const _id = toId(req.params.id);
  if (_id.equals(req.user!._id)) throw new HttpError(409, "You can't change your own admin account here.");
  const user = await users().findOne({ _id });
  if (!user) throw new HttpError(404, "We could not find that user.");
  return user;
}

/** Better Auth may store the user id as an ObjectId or as text, so both are matched. */
async function endSessions(id: { toHexString(): string }) {
  await db().collection("session").deleteMany({ userId: { $in: [id, id.toHexString()] } });
}

userRoutes.patch("/:id/role", verifyAdmin, async (req, res) => {
  const { role } = z.object({ role: z.enum(ROLES) }).parse(req.body);
  const user = await otherUser(req);
  await users().updateOne({ _id: user._id }, { $set: { role, updatedAt: new Date() } });
  res.json({ role });
});

userRoutes.patch("/:id/block", verifyAdmin, async (req, res) => {
  const { blocked } = z.object({ blocked: z.boolean() }).parse(req.body);
  const user = await otherUser(req);
  await users().updateOne({ _id: user._id }, { $set: { blocked, updatedAt: new Date() } });
  if (blocked) await endSessions(user._id);
  res.json({ blocked });
});

userRoutes.delete("/:id", verifyAdmin, async (req, res) => {
  const user = await otherUser(req);
  const [rentals, items] = await Promise.all([
    bookings().countDocuments({ $or: [{ customerId: user._id }, { ownerId: user._id }] }),
    equipment().countDocuments({ ownerId: user._id }),
  ]);
  if (rentals || items) {
    throw new HttpError(409, "This user has equipment or rental records. Suspend the account instead.");
  }
  await endSessions(user._id);
  await db().collection("account").deleteMany({ userId: { $in: [user._id, user._id.toHexString()] } });
  await favorites().deleteMany({ userId: user._id });
  await users().deleteOne({ _id: user._id });
  res.json({ deleted: true });
});
