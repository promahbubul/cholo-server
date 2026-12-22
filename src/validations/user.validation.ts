import { z } from "zod";
import { USER_ROLES } from "../models/user.model.js";
import { pagination } from "./common.js";

// GET /api/users (admin), e.g. ?search=rahim&role=owner&status=blocked&page=2
export const listUsersQuerySchema = z.object({
  search: z.string().trim().max(50).optional(),
  role: z.enum(USER_ROLES).optional(),
  status: z.enum(["active", "blocked"]).optional(),
  ...pagination,
});

// PATCH /api/users/:id/role (admin)
export const updateRoleSchema = z.object({ role: z.enum(USER_ROLES) });

// PATCH /api/users/:id/block (admin)
export const updateBlockSchema = z.object({ isBlocked: z.boolean() });

// PATCH /api/users/me (any logged-in user): only safe fields. Role and isBlocked
// are not here, so nobody can promote or unblock themselves through this route.
export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(50).optional(),
  photo: z.union([z.url("Photo must be a valid URL"), z.literal("")]).optional(),
});

export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export type UpdateBlockInput = z.infer<typeof updateBlockSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
