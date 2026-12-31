import type { ObjectId } from "mongodb";

export const ROLES = ["customer", "owner", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const RENTAL_TYPES = ["Daily", "Weekly", "Monthly"] as const;
export type RentalType = (typeof RENTAL_TYPES)[number];

export const CATEGORIES = [
  "Construction Equipment",
  "Photography Equipment",
  "Vehicles & Transportation",
  "Agriculture Equipment",
  "Electronics",
  "Event Equipment",
] as const;

export const CONDITIONS = ["New", "Excellent", "Good", "Fair"] as const;
export const EQUIPMENT_STATUSES = ["pending", "approved", "rejected"] as const;
export type EquipmentStatus = (typeof EQUIPMENT_STATUSES)[number];

export const BOOKING_STATUSES = ["pending", "confirmed", "ongoing", "completed", "cancelled"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export type PaymentStatus = "unpaid" | "paid" | "refunded";

/** Shared with Better Auth on the client, which owns this collection. */
export interface UserDoc {
  _id: ObjectId;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  role?: Role;
  phone?: string | null;
  address?: string | null;
  blocked?: boolean;
  isDemo?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface EquipmentDoc {
  _id: ObjectId;
  name: string;
  description: string;
  category: (typeof CATEGORIES)[number];
  location: string;
  price: number;
  rentalType: RentalType;
  quantity: number;
  condition: (typeof CONDITIONS)[number];
  brand: string;
  model: string;
  image: string;
  terms: string;
  status: EquipmentStatus;
  ownerId: ObjectId;
  /** Raised inside every booking transaction so two bookings of one item can't pass the stock check together. */
  bookingLock?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface BookingDoc {
  _id: ObjectId;
  equipmentId: ObjectId;
  ownerId: ObjectId;
  customerId: ObjectId;
  /** Copied at booking time, so the record stays right if the listing changes later. */
  equipment: { name: string; image: string; category: string; price: number; rentalType: RentalType };
  startDate: string;
  endDate: string;
  days: number;
  units: number;
  quantity: number;
  phone: string;
  address: string;
  notes: string;
  amount: number;
  paymentStatus: PaymentStatus;
  status: BookingStatus;
  holdExpiresAt?: Date | null;
  stripeSessionId?: string | null;
  checkoutUrl?: string | null;
  isDemo?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentDoc {
  _id: ObjectId;
  bookingId: ObjectId;
  equipmentId: ObjectId;
  ownerId: ObjectId;
  customerId: ObjectId;
  amount: number;
  currency: string;
  stripeSessionId: string;
  transactionId: string;
  status: "paid" | "refunded";
  isDemo?: boolean;
  paidAt: Date;
}

export interface FavoriteDoc {
  _id: ObjectId;
  userId: ObjectId;
  equipmentId: ObjectId;
  createdAt: Date;
}

export interface ReviewDoc {
  _id: ObjectId;
  bookingId: ObjectId;
  equipmentId: ObjectId;
  customerId: ObjectId;
  rating: number;
  comment: string;
  isDemo?: boolean;
  createdAt: Date;
}
