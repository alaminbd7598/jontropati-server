# Jontropati API

The backend of Jontropati, an equipment rental platform. Owners list equipment, an admin approves it, and customers book it for a period and pay with Stripe.

- **Live API:** https://jontropati-server-zeta.vercel.app
- **Live site:** https://jontropati-client.vercel.app
- **Client code:** https://github.com/alaminbd7598/jontropati-client

## Key features

- Search, filters, sorting and pagination run in MongoDB, not in the browser.
- JWT checks with `verifyToken`, and role checks with `verifyRenter`, `verifyOwner` and `verifyAdmin`.
- Bookings run in a transaction, so two people can't take the last item for the same dates.
- Stripe Checkout. A payment is recorded once, even if Stripe and the browser both report it.
- Unpaid bookings release their stock after about half an hour.
- A daily job (`node-cron`, or Vercel Cron on Vercel) starts and completes rentals by date.
- Analytics for admins and owners, calculated from users, equipment, bookings and payments.

## Main routes

All routes start with `/api/v1`.

| Route | Who | What |
| --- | --- | --- |
| `GET /equipment` | Everyone | Approved equipment with search, filters, sorting and pages |
| `GET /equipment/:id` | Logged in | Full details |
| `POST /equipment`, `GET /equipment/mine` | Owner | Add and list own equipment |
| `PATCH /equipment/:id/status` | Admin | Approve or reject |
| `POST /bookings`, `GET /bookings/mine` | Customer | Book and list own rentals |
| `GET /bookings/owner`, `GET /bookings/all` | Owner, admin | Rental records |
| `POST /payments/confirm`, `POST /payments/webhook` | Customer, Stripe | Record a payment |
| `GET /favorites`, `PUT` and `DELETE /favorites/:id` | Customer | Saved equipment |
| `GET /users`, `PATCH /users/:id/role` | Admin | Manage users |
| `GET /analytics/admin`, `GET /analytics/owner` | Admin, owner | Dashboard numbers |

## Run it locally

You need Node 22 or newer, and MongoDB as a replica set (Atlas works).

```bash
npm install
cp .env.example .env   # fill in the values
npm run seed
npm run dev
```

The seed adds an admin, demo accounts, equipment and past rentals. Demo reviews and payments are marked `isDemo` in the database.

## Packages

express, mongodb, stripe, jose, zod, cors, node-cron, better-auth (password hashing for seeded accounts), typescript, tsx

Photos in the demo data come from [Unsplash](https://unsplash.com).
