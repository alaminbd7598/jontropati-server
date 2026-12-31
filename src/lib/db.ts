import { MongoClient, type Db } from "mongodb";
import type { BookingDoc, EquipmentDoc, FavoriteDoc, PaymentDoc, ReviewDoc, UserDoc } from "../types.js";
import { env } from "./env.js";

let client: MongoClient | undefined;

export function mongo(): MongoClient {
  client ??= new MongoClient(env().MONGODB_URI, { maxPoolSize: 10, serverSelectionTimeoutMS: 8000 });
  return client;
}

export function db(): Db {
  return mongo().db(env().DB_NAME);
}

export const users = () => db().collection<UserDoc>("user");
export const equipment = () => db().collection<EquipmentDoc>("equipment");
export const bookings = () => db().collection<BookingDoc>("bookings");
export const payments = () => db().collection<PaymentDoc>("payments");
export const favorites = () => db().collection<FavoriteDoc>("favorites");
export const reviews = () => db().collection<ReviewDoc>("reviews");

export async function ensureIndexes() {
  await Promise.all([
    // Better Auth makes the same index from the client side, so both must use its name.
    users().createIndex({ email: 1 }, { unique: true, name: "user_email_uidx" }),
    equipment().createIndex({ status: 1, createdAt: -1 }),
    equipment().createIndex({ status: 1, category: 1, price: 1 }),
    equipment().createIndex({ ownerId: 1, createdAt: -1 }),
    bookings().createIndex({ equipmentId: 1, startDate: 1, endDate: 1 }),
    bookings().createIndex({ customerId: 1, createdAt: -1 }),
    bookings().createIndex({ ownerId: 1, createdAt: -1 }),
    bookings().createIndex({ status: 1, endDate: 1 }),
    payments().createIndex({ stripeSessionId: 1 }, { unique: true }),
    payments().createIndex({ ownerId: 1, paidAt: -1 }),
    favorites().createIndex({ userId: 1, equipmentId: 1 }, { unique: true }),
    reviews().createIndex({ bookingId: 1 }, { unique: true }),
    reviews().createIndex({ equipmentId: 1, createdAt: -1 }),
  ]);
}
