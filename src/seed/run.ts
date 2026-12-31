import { hashPassword } from "better-auth/crypto";
import { ObjectId } from "mongodb";
import { bookings, db, ensureIndexes, equipment, mongo, payments, reviews, users } from "../lib/db.js";
import { env } from "../lib/env.js";
import { addDays, quote, today } from "../lib/rental.js";
import type { Role } from "../types.js";
import { CUSTOMERS, ITEMS, OWNERS, RENTALS } from "./data.js";

// Safe to run again: it only adds what is missing and never changes or deletes existing records.
const now = new Date();

async function ensureUser(
  person: { name: string; email: string; phone?: string; address?: string },
  role: Role,
  password: string,
  isDemo: boolean,
): Promise<ObjectId> {
  const email = person.email.toLowerCase();
  const found = await users().findOne({ email });
  if (found) {
    // Early demo numbers looked like real ones, so they move to a prefix no operator uses.
    if (isDemo && person.phone && found.phone?.startsWith("+880 1700-000")) {
      await users().updateOne({ _id: found._id }, { $set: { phone: person.phone } });
      await bookings().updateMany({ customerId: found._id, phone: found.phone }, { $set: { phone: person.phone } });
    }
    return found._id;
  }
  const _id = new ObjectId();
  await users().insertOne({
    _id, name: person.name, email, emailVerified: true, image: null, role,
    phone: person.phone ?? "", address: person.address ?? "", blocked: false, isDemo,
    createdAt: new Date(now.getTime() - (isDemo ? 340 : 350) * 86_400_000), updatedAt: now,
  });
  await db().collection("account").insertOne({
    userId: _id, accountId: _id.toHexString(), providerId: "credential",
    password: await hashPassword(password), createdAt: now, updatedAt: now,
  });
  return _id;
}

async function seed() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_PASSWORD } = env();
  await ensureIndexes();
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    await ensureUser({ name: "Site Admin", email: ADMIN_EMAIL }, "admin", ADMIN_PASSWORD, false);
  } else {
    console.warn("ADMIN_EMAIL or ADMIN_PASSWORD is not set, so no admin was made.");
  }
  if (!DEMO_PASSWORD) {
    console.warn("DEMO_PASSWORD is not set, so no demo content was made.");
    return;
  }

  const people = new Map<string, ObjectId>();
  for (const [list, role] of [[OWNERS, "owner"], [CUSTOMERS, "customer"]] as const) {
    for (const p of list) {
      people.set(p.key, await ensureUser({ ...p, email: `${p.key}@jontropati.example` }, role, DEMO_PASSWORD, true));
    }
  }

  // A marker per seed set, so equipment the admin deletes does not come back with the next deploy.
  const marker = db().collection<{ _id: string; at: Date }>("seeds");
  if (await marker.findOne({ _id: "demo-v1" })) {
    console.log("Demo content is already in place.");
    return;
  }

  const items = new Map<string, ObjectId>();
  for (const [i, { key, owner, status = "approved", ...rest }] of ITEMS.entries()) {
    const _id = new ObjectId();
    const createdAt = new Date(now.getTime() - (status === "pending" ? i : 336 - i) * 3_600_000 * (status === "pending" ? 1 : 24));
    await equipment().insertOne({ _id, ...rest, status, ownerId: people.get(owner)!, createdAt, updatedAt: createdAt });
    items.set(key, _id);
  }

  for (const r of RENTALS) {
    const item = ITEMS.find((i) => i.key === r.item)!;
    const startDate = addDays(today(), -r.ago);
    const endDate = addDays(startDate, r.days - 1);
    const price = quote(item.price, item.rentalType, startDate, endDate, r.quantity);
    const bookedAt = new Date(Date.parse(`${startDate}T05:00:00Z`) - 3 * 86_400_000);
    const customer = CUSTOMERS.find((c) => c.key === r.customer)!;
    const ids = {
      equipmentId: items.get(r.item)!, ownerId: people.get(item.owner)!, customerId: people.get(r.customer)!,
    };
    const _id = new ObjectId();
    await bookings().insertOne({
      _id, ...ids, ...price,
      equipment: { name: item.name, image: item.image, category: item.category, price: item.price, rentalType: item.rentalType },
      startDate, endDate, quantity: r.quantity, phone: customer.phone, address: customer.address, notes: "",
      paymentStatus: "paid", status: endDate < today() ? "completed" : "ongoing", isDemo: true, createdAt: bookedAt, updatedAt: bookedAt,
    });
    await payments().insertOne({
      _id: new ObjectId(), bookingId: _id, ...ids, amount: price.amount, currency: "bdt",
      stripeSessionId: `demo_${_id}`, transactionId: `demo_${_id}`, status: "paid", isDemo: true, paidAt: bookedAt,
    });
    if (r.review) {
      await reviews().insertOne({
        _id: new ObjectId(), bookingId: _id, equipmentId: ids.equipmentId, customerId: ids.customerId,
        rating: r.review[0], comment: r.review[1], isDemo: true, createdAt: new Date(`${endDate}T10:00:00Z`),
      });
    }
  }
  await marker.insertOne({ _id: "demo-v1", at: now });
  console.log(`Added ${ITEMS.length} equipment items and ${RENTALS.length} demo rentals.`);
}

async function main() {
  if (!process.env.MONGODB_URI) {
    // Lets the very first deployment finish before the database is connected.
    console.warn("MONGODB_URI is not set, so the database was not prepared.");
    return;
  }
  try {
    await seed();
  } finally {
    await mongo().close();
  }
}

await main();
