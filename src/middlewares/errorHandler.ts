import type { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError.js";
import { isProduction } from "../config/env.js";

// No route matched → 404
export function notFound(req: Request, res: Response) {
  res.status(404).json({ success: false, message: `Route not found: ${req.originalUrl}` });
}

// Express 5 sends every thrown error (even from async functions) here.
// Express knows this is an error handler because it has 4 parameters.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ success: false, message: err.message });
  }

  // MongoDB duplicate key error, e.g. an email that is already registered
  if (typeof err === "object" && err !== null && "code" in err && err.code === 11000) {
    return res.status(409).json({ success: false, message: "This record already exists" });
  }

  // Something we did not expect: log it, but do not leak details to the client
  console.error("💥 Unexpected error:", err);
  res.status(500).json({
    success: false,
    message: isProduction ? "Something went wrong" : String(err),
  });
}
