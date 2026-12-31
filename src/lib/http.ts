import type { ErrorRequestHandler, RequestHandler } from "express";
import { ObjectId } from "mongodb";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function toId(value: unknown): ObjectId {
  if (typeof value !== "string" || !ObjectId.isValid(value) || value.length !== 24) {
    throw new HttpError(404, "We could not find that record.");
  }
  return new ObjectId(value);
}

export const notFound: RequestHandler = (req, res) => {
  res.status(404).json({ message: `No route for ${req.method} ${req.path}` });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ message: err.message });
    return;
  }
  if (err instanceof ZodError) {
    const first = err.issues[0];
    res.status(400).json({
      message: first ? `${first.path.join(".") || "Input"}: ${first.message}` : "Please check the form.",
      issues: err.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
    });
    return;
  }
  if (typeof err?.status === "number" && err.status < 500) {
    res.status(err.status).json({ message: "The request could not be read." });
    return;
  }
  console.error(err);
  res.status(500).json({ message: "Something went wrong on our side. Please try again." });
};

export function pageOf(query: Record<string, unknown>, defaultLimit: number) {
  const page = Math.max(1, Math.trunc(Number(query.page)) || 1);
  const limit = Math.min(50, Math.max(1, Math.trunc(Number(query.limit)) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}
