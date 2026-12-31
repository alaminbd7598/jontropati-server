import { Router } from "express";
import { equipment, favorites } from "../lib/db.js";
import { HttpError, toId } from "../lib/http.js";
import { verifyRenter, verifyToken } from "../middleware/auth.js";

export const favoriteRoutes = Router();
favoriteRoutes.use(verifyToken, verifyRenter);

favoriteRoutes.get("/", async (req, res) => {
  const items = await favorites()
    .aggregate([
      { $match: { userId: req.user!._id } },
      { $sort: { createdAt: -1 } },
      { $lookup: { from: "equipment", localField: "equipmentId", foreignField: "_id", as: "equipment" } },
      { $unwind: "$equipment" },
      { $match: { "equipment.status": "approved" } },
      {
        $project: {
          createdAt: 1,
          "equipment._id": 1, "equipment.name": 1, "equipment.image": 1, "equipment.category": 1,
          "equipment.price": 1, "equipment.rentalType": 1, "equipment.location": 1,
        },
      },
    ])
    .toArray();
  res.json(items);
});

favoriteRoutes.put("/:equipmentId", async (req, res) => {
  const equipmentId = toId(req.params.equipmentId);
  if (!(await equipment().findOne({ _id: equipmentId, status: "approved" }))) {
    throw new HttpError(404, "This equipment is not available.");
  }
  await favorites().updateOne(
    { userId: req.user!._id, equipmentId },
    { $setOnInsert: { createdAt: new Date() } },
    { upsert: true },
  );
  res.json({ isFavorite: true });
});

favoriteRoutes.delete("/:equipmentId", async (req, res) => {
  await favorites().deleteOne({ userId: req.user!._id, equipmentId: toId(req.params.equipmentId) });
  res.json({ isFavorite: false });
});
