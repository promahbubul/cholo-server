import type { UserRole } from "../models/user.model.js";

// Teach TypeScript that, after verifyToken runs, req.user exists.
declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: UserRole };
    }
  }
}

export {};
