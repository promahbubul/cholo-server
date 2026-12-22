import { z } from "zod";

// A MongoDB ObjectId: 24 hex characters
export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

// ?page=2&limit=10, shared by every paginated list
export const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
};
