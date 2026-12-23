import type { Request, Response } from "express";
import { User } from "../models/user.model.js";
import { AppError } from "../utils/AppError.js";
import { escapeRegex } from "../utils/escapeRegex.js";
import {
  listUsersQuerySchema,
  type UpdateRoleInput,
  type UpdateBlockInput,
  type UpdateProfileInput,
} from "../validations/user.validation.js";

// What the admin table shows. The password is select: false in the model,
// so it never comes back anyway, but we list the fields explicitly to be clear.
const ADMIN_FIELDS = "name email photo role isBlocked provider createdAt";

// GET /api/users (admin)
export async function listUsers(req: Request, res: Response) {
  const q = listUsersQuerySchema.parse(req.query);

  const filter: Record<string, unknown> = {};
  if (q.search) {
    const regex = new RegExp(escapeRegex(q.search), "i");
    filter.$or = [{ name: regex }, { email: regex }];
  }
  if (q.role) filter.role = q.role;
  if (q.status) filter.isBlocked = q.status === "blocked";

  const [users, total] = await Promise.all([
    User.find(filter)
      .select(ADMIN_FIELDS)
      .sort({ createdAt: -1, _id: 1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit),
    User.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: users,
    meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  });
}

// Load the user an admin wants to change, and refuse two cases:
// 1. Yourself: if the only admin demoted or blocked themselves, nobody could ever
//    reach the admin dashboard again.
// 2. Another admin: the demo admin login is shared with reviewers, so one admin must
//    not be able to lock out the others. Admin accounts are managed with the seed scripts.
async function findEditableUser(req: Request, action: string) {
  if (req.params.id === req.user!.id) throw new AppError(400, `You cannot ${action} your own account`);

  const user = await User.findById(req.params.id).select(ADMIN_FIELDS);
  if (!user) throw new AppError(404, "User not found");
  if (user.role === "admin") throw new AppError(403, `You cannot ${action} another admin`);
  return user;
}

// PATCH /api/users/:id/role (admin)
export async function updateUserRole(req: Request, res: Response) {
  const user = await findEditableUser(req, "change the role of");
  const { role } = req.body as UpdateRoleInput;

  user.role = role;
  await user.save();

  // No need to touch their token: verifyToken reads the role from the database
  // on every request, so the new role applies from their very next click.
  res.json({ success: true, message: `Role changed to ${role}`, data: user });
}

// PATCH /api/users/:id/block (admin)
export async function updateUserBlock(req: Request, res: Response) {
  const user = await findEditableUser(req, "block");
  const { isBlocked } = req.body as UpdateBlockInput;

  user.isBlocked = isBlocked;
  await user.save();

  res.json({ success: true, message: isBlocked ? "User blocked" : "User unblocked", data: user });
}

// PATCH /api/users/me (any logged-in user): edit your own name and photo
export async function updateMyProfile(req: Request, res: Response) {
  const body = req.body as UpdateProfileInput;
  const user = await User.findByIdAndUpdate(req.user!.id, body, { returnDocument: "after", runValidators: true });
  if (!user) throw new AppError(404, "User not found");

  res.json({
    success: true,
    message: "Profile updated",
    data: { id: user.id, name: user.name, email: user.email, photo: user.photo, role: user.role },
  });
}
