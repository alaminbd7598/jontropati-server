import { ObjectId } from "mongodb";
import Stripe from "stripe";
import { bookings, mongo, payments } from "../lib/db.js";
import { env } from "../lib/env.js";
import { HttpError } from "../lib/http.js";
import type { BookingDoc } from "../types.js";

/** Stripe allows no shorter checkout than 30 minutes. The stock hold lasts a little longer than that. */
const CHECKOUT_MINUTES = 31;
export const HOLD_MINUTES = 36;

let client: Stripe | undefined;
export function stripe(): Stripe {
  const key = env().STRIPE_SECRET_KEY;
  if (!key) throw new HttpError(503, "Payments are not set up yet.");
  client ??= new Stripe(key);
  return client;
}

export async function openCheckout(booking: BookingDoc, email: string) {
  const site = env().CLIENT_URL;
  const { units, quantity, equipment } = booking;
  const unit = { Daily: "day", Weekly: "week", Monthly: "month" }[equipment.rentalType];
  return stripe().checkout.sessions.create({
    mode: "payment",
    customer_email: email,
    client_reference_id: String(booking._id),
    metadata: { bookingId: String(booking._id) },
    expires_at: Math.floor(Date.now() / 1000) + CHECKOUT_MINUTES * 60,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "bdt",
          unit_amount: Math.round(booking.amount * 100),
          product_data: {
            name: equipment.name,
            description: `${booking.startDate} to ${booking.endDate}, ${units} ${unit}${units > 1 ? "s" : ""}, quantity ${quantity}`,
          },
        },
      },
    ],
    success_url: `${site}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}/payment/cancelled?booking=${booking._id}`,
  });
}

/** Records a paid checkout once, however many times Stripe or the browser reports it. */
export async function recordPayment(checkout: Stripe.Checkout.Session): Promise<BookingDoc | null> {
  const bookingId = checkout.metadata?.bookingId;
  if (checkout.payment_status !== "paid" || !bookingId || !ObjectId.isValid(bookingId)) return null;
  const _id = new ObjectId(bookingId);
  const transactionId =
    typeof checkout.payment_intent === "string" ? checkout.payment_intent : (checkout.payment_intent?.id ?? checkout.id);

  await mongo().withSession((session) =>
    session.withTransaction(async () => {
      const booking = await bookings().findOne({ _id, stripeSessionId: checkout.id }, { session });
      if (!booking || booking.paymentStatus !== "unpaid") return;
      const now = new Date();
      await payments().insertOne(
        {
          _id: new ObjectId(),
          bookingId: _id,
          equipmentId: booking.equipmentId,
          ownerId: booking.ownerId,
          customerId: booking.customerId,
          amount: (checkout.amount_total ?? 0) / 100,
          currency: checkout.currency ?? "bdt",
          stripeSessionId: checkout.id,
          transactionId,
          status: "paid",
          paidAt: now,
        },
        { session },
      );
      await bookings().updateOne(
        { _id },
        { $set: { paymentStatus: "paid", status: "confirmed", holdExpiresAt: null, checkoutUrl: null, updatedAt: now } },
        { session },
      );
    }),
  );
  return bookings().findOne({ _id });
}

/** Stops an unpaid booking. If Stripe took the money in the meantime, keeps it as paid instead. */
export async function releaseHold(booking: BookingDoc): Promise<"paid" | "released"> {
  if (booking.stripeSessionId) {
    let checkout = await stripe().checkout.sessions.retrieve(booking.stripeSessionId);
    if (checkout.status === "open") {
      try {
        checkout = await stripe().checkout.sessions.expire(checkout.id);
      } catch {
        checkout = await stripe().checkout.sessions.retrieve(checkout.id);
      }
    }
    if (checkout.payment_status === "paid") {
      await recordPayment(checkout);
      return "paid";
    }
  }
  await bookings().updateOne(
    { _id: booking._id, paymentStatus: "unpaid" },
    { $set: { status: "cancelled", holdExpiresAt: null, checkoutUrl: null, updatedAt: new Date() } },
  );
  return "released";
}

export async function refundBooking(booking: BookingDoc) {
  const payment = await payments().findOne({ bookingId: booking._id, status: "paid" });
  if (!payment) return;
  if (!payment.isDemo) {
    await stripe().refunds.create(
      { payment_intent: payment.transactionId },
      { idempotencyKey: `refund-${payment._id}` },
    );
  }
  await payments().updateOne({ _id: payment._id }, { $set: { status: "refunded" } });
}
