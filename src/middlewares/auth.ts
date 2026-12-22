import type { Request, Response, NextFunction } from "express";
import { User, type UserRole } from "../models/user.model.js";
import { getTokenFromCookies, verifyJwt } from "../utils/jwt.js";
import { AppError } from "../utils/AppError.js";

// Step 1 of every private API: "Who are you?"
export async function verifyToken(req: Request, _res: Response, next: NextFunction) {
  const token = getTokenFromCookies(req.cookies);
  if (!token) throw new AppError(401, "Please log in first");

  let userId: string;
  try {
    userId = verifyJwt(token).id;
  } catch {
    throw new AppError(401, "Session expired or invalid, please log in again");
  }

  // We look the user up in the database instead of trusting the token alone.
  // So if the admin blocks a user or changes their role, it applies right away,
  // not only after the old token expires.
  const user = await User.findById(userId);
  if (!user) throw new AppError(401, "User no longer exists");
  if (user.isBlocked) throw new AppError(403, "Your account has been blocked");

  req.user = { id: user.id, role: user.role };
  next();
}

// Step 2: "Are you allowed to do this?"
// Usage: router.get("/admin/users", verifyToken, verifyRole("admin"), handler)
export function verifyRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      // A valid token is not enough: the role must match too
      throw new AppError(403, "You do not have permission to do this");
    }
    next();
  };
}

export const verifyAdmin = verifyRole("admin");
export const verifyOwner = verifyRole("owner");
