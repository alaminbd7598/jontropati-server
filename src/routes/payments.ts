import express, { Router } from "express";
import { bookings, payments } from "../lib/db.js";
import { env } from "../lib/env.js";
import { HttpError } from "../lib/http.js";
import { verifyRenter, verifyToken } from "../middleware/auth.js";
import { recordPayment, releaseHold, stripe } from "../services/checkout.js";

export const paymentRoutes = Router();

/** Mounted before the JSON parser, because Stripe signs the raw body. */
export const webhookRoute = Router();
webhookRoute.post("/", express.raw({ type: "application/json" }), async (req, res) => {
  const secret = env().STRIPE_WEBHOOK_SECRET;
  const signature = req.headers["stripe-signature"];
  if (!secret || !signature) throw new HttpError(400, "Webhook is not set up.");
  let event;
  try {
    event = stripe().webhooks.constructEvent(req.body, signature, secret);
  } catch {
    throw new HttpError(400, "Invalid signature.");
  }
  if (event.type === "checkout.session.completed") {
    await recordPayment(event.data.object);
  } else if (event.type === "checkout.session.expired") {
    const booking = await bookings().findOne({ stripeSessionId: event.data.object.id, status: "pending" });
    if (booking) await releaseHold(booking);
  }
  res.json({ received: true });
});

// The success page calls this. It asks Stripe directly, so nobody can fake a payment by opening the page.
paymentRoutes.post("/confirm", verifyToken, verifyRenter, async (req, res) => {
  const sessionId = String(req.body?.sessionId ?? "");
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) throw new HttpError(400, "This payment link is not valid.");
  const mine = { stripeSessionId: sessionId, customerId: req.user!._id };
  let booking = await bookings().findOne(mine);
  if (!booking) throw new HttpError(404, "We could not find this payment.");
  if (booking.paymentStatus === "unpaid") {
    await recordPayment(await stripe().checkout.sessions.retrieve(sessionId));
    booking = await bookings().findOne(mine);
  }
  if (!booking || booking.paymentStatus === "unpaid") throw new HttpError(402, "This payment is not complete yet.");
  const payment = await payments().findOne({ bookingId: booking._id });
  res.json({
    bookingId: booking._id,
    equipment: booking.equipment,
    startDate: booking.startDate,
    endDate: booking.endDate,
    quantity: booking.quantity,
    amount: payment?.amount ?? booking.amount,
    transactionId: payment?.transactionId,
    paidAt: payment?.paidAt,
  });
});
