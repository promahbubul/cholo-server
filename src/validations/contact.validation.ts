import { z } from "zod";
import { pagination } from "./common.js";

export const CONTACT_SUBJECTS = ["booking", "payment", "owner", "other"] as const;

// POST /api/contact (public)
export const createContactSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(50),
  email: z.email("Enter a valid email").trim().toLowerCase(),
  subject: z.enum(CONTACT_SUBJECTS, "Choose a topic"),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(2000, "Message must be 2000 characters or less"),
  // Honeypot: a field hidden from people. Bots fill in every field they find,
  // so a value here means "not a human". The controller pretends it worked.
  website: z.string().max(200).optional(),
});

// GET /api/contact (admin), e.g. ?status=unread&page=2
export const listContactQuerySchema = z.object({
  status: z.enum(["read", "unread"]).optional(),
  ...pagination,
});

// PATCH /api/contact/:id (admin)
export const updateContactSchema = z.object({ isRead: z.boolean() });

export type CreateContactInput = z.infer<typeof createContactSchema>;
export type UpdateContactInput = z.infer<typeof updateContactSchema>;
