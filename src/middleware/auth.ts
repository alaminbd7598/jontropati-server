import type { NextFunction, Request, RequestHandler, Response } from "express";
import { createLocalJWKSet, jwtVerify, type JWK } from "jose";
import { ObjectId } from "mongodb";
import { db, users } from "../lib/db.js";
import { HttpError } from "../lib/http.js";
import type { Role, UserDoc } from "../types.js";

declare global {
  namespace Express {
    interface Request {
      user?: UserDoc & { role: Role };
    }
  }
}

let keySet: { at: number; verify: ReturnType<typeof createLocalJWKSet> } | undefined;

/** Better Auth signs the tokens and keeps its public keys in the shared database. */
async function publicKeys(fresh = false) {
  if (keySet && !fresh && Date.now() - keySet.at < 5 * 60_000) return keySet.verify;
  const rows = await db().collection<{ publicKey: string; alg?: string }>("jwks").find().toArray();
  const keys = rows.map((r) => ({
    ...(JSON.parse(r.publicKey) as JWK),
    kid: String(r._id),
    alg: r.alg ?? "EdDSA",
  }));
  keySet = { at: Date.now(), verify: createLocalJWKSet({ keys }) };
  return keySet.verify;
}

async function readToken(token: string) {
  const options = { issuer: "jontropati", audience: "jontropati-api" };
  try {
    return (await jwtVerify(token, await publicKeys(), options)).payload;
  } catch (err) {
    // The key may be newer than our copy.
    if ((err as { code?: string }).code !== "ERR_JWKS_NO_MATCHING_KEY") throw err;
    return (await jwtVerify(token, await publicKeys(true), options)).payload;
  }
}

/** Checks the JWT, then loads the account so a role change or a block applies at once. */
export const verifyToken: RequestHandler = async (req, _res, next) => {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) throw new HttpError(401, "Please log in first.");
  let id: string | undefined;
  try {
    id = (await readToken(token)).sub;
  } catch (err) {
    if (!String((err as { code?: string }).code).startsWith("ERR_J")) throw err;
    throw new HttpError(401, "Your login has expired. Please log in again.");
  }
  if (!id || !ObjectId.isValid(id)) throw new HttpError(401, "Please log in again.");
  const user = await users().findOne({ _id: new ObjectId(id) });
  if (!user) throw new HttpError(401, "This account no longer exists.");
  if (user.blocked) throw new HttpError(403, "This account is suspended. Please contact the admin.");
  req.user = { ...user, role: user.role ?? "customer" };
  next();
};

const allow = (role: Role, message: string) => (req: Request, _res: Response, next: NextFunction) => {
  if (req.user?.role !== role) throw new HttpError(403, message);
  next();
};

export const verifyRenter = allow("customer", "Only customer accounts can do this.");
export const verifyOwner = allow("owner", "Only equipment owners can do this.");
export const verifyAdmin = allow("admin", "Only an admin can do this.");
