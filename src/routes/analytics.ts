import { Router } from "express";
import type { Document, Filter, ObjectId } from "mongodb";
import { bookings, equipment, payments, users } from "../lib/db.js";
import { today } from "../lib/rental.js";
import { verifyAdmin, verifyOwner, verifyToken } from "../middleware/auth.js";
import type { BookingDoc } from "../types.js";
import { refreshStatuses } from "../services/lifecycle.js";

export const analyticsRoutes = Router();
analyticsRoutes.use(verifyToken);

/** The last twelve months as YYYY-MM, oldest first. */
function lastMonths(count = 12): string[] {
  const [y, m] = today().split("-").map(Number) as [number, number];
  return Array.from({ length: count }, (_, i) =>
    new Date(Date.UTC(y, m - 1 - (count - 1 - i), 1)).toISOString().slice(0, 7),
  );
}

const monthOf = (field: string) => ({ $dateToString: { date: field, format: "%Y-%m", timezone: "+06:00" } });

async function sumByMonth(collection: "bookings" | "payments", match: Document) {
  const months = lastMonths();
  const field = collection === "bookings" ? "$createdAt" : "$paidAt";
  const source = collection === "bookings" ? bookings() : payments();
  const rows = await source
    .aggregate<{ _id: string; count: number; amount: number }>([
      { $match: match },
      { $group: { _id: monthOf(field), count: { $sum: 1 }, amount: { $sum: "$amount" } } },
    ])
    .toArray();
  return months.map((month) => {
    const row = rows.find((r) => r._id === month);
    return { month, count: row?.count ?? 0, amount: row?.amount ?? 0 };
  });
}

async function revenue(match: Document): Promise<number> {
  const [row] = await payments()
    .aggregate<{ total: number }>([
      { $match: { ...match, status: "paid" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ])
    .toArray();
  return row?.total ?? 0;
}

/** Unpaid checkouts that ended are not real bookings, so they are left out of the counts. */
const realBooking: Filter<BookingDoc> = { $nor: [{ status: "cancelled", paymentStatus: "unpaid" }] };

analyticsRoutes.get("/admin", verifyAdmin, async (_req, res) => {
  await refreshStatuses();
  const [totalUsers, totalEquipment, pendingApprovals, totalBookings, completedRentals, totalRevenue, monthly, monthlyRevenue, byCategory] =
    await Promise.all([
      users().countDocuments(),
      equipment().countDocuments(),
      equipment().countDocuments({ status: "pending" }),
      bookings().countDocuments(realBooking),
      bookings().countDocuments({ status: "completed" }),
      revenue({}),
      sumByMonth("bookings", realBooking),
      sumByMonth("payments", { status: "paid" }),
      equipment()
        .aggregate([
          { $group: { _id: "$category", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $project: { _id: 0, category: "$_id", count: 1 } },
        ])
        .toArray(),
    ]);
  res.json({
    totalUsers, totalEquipment, pendingApprovals, totalBookings, completedRentals, totalRevenue, byCategory,
    monthly: monthly.map((m, i) => ({ month: m.month, bookings: m.count, revenue: monthlyRevenue[i]!.amount })),
  });
});

analyticsRoutes.get("/owner", verifyOwner, async (req, res) => {
  await refreshStatuses();
  const ownerId: ObjectId = req.user!._id;
  const [totalEquipment, pendingApprovals, activeRentals, completedRentals, totalEarnings, monthly, topEquipment] =
    await Promise.all([
      equipment().countDocuments({ ownerId }),
      equipment().countDocuments({ ownerId, status: "pending" }),
      bookings().countDocuments({ ownerId, status: { $in: ["confirmed", "ongoing"] } }),
      bookings().countDocuments({ ownerId, status: "completed" }),
      revenue({ ownerId }),
      sumByMonth("payments", { ownerId, status: "paid" }),
      bookings()
        .aggregate([
          { $match: { ownerId, paymentStatus: "paid" } },
          { $group: { _id: "$equipmentId", name: { $last: "$equipment.name" }, earned: { $sum: "$amount" }, rentals: { $sum: 1 } } },
          { $sort: { earned: -1 } },
          { $limit: 5 },
        ])
        .toArray(),
    ]);
  res.json({
    totalEquipment, pendingApprovals, activeRentals, completedRentals, totalEarnings, topEquipment,
    monthly: monthly.map((m) => ({ month: m.month, earnings: m.amount, rentals: m.count })),
  });
});
