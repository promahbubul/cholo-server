import type { Request, Response } from "express";
import { ContactMessage } from "../models/contactMessage.model.js";
import { AppError } from "../utils/AppError.js";
import {
  listContactQuerySchema,
  type CreateContactInput,
  type UpdateContactInput,
} from "../validations/contact.validation.js";

const MAX_PER_HOUR = 3; // per email address, so one person cannot flood the inbox

// POST /api/contact (public)
export async function createContactMessage(req: Request, res: Response) {
  const { website, ...data } = req.body as CreateContactInput;
  const reply = { success: true, message: "Thanks! We got your message." };

  // A bot filled the hidden field: answer "ok" so it does not try again, but save nothing
  if (website) return res.status(201).json(reply);

  const lastHour = new Date(Date.now() - 60 * 60 * 1000);
  const recent = await ContactMessage.countDocuments({ email: data.email, createdAt: { $gte: lastHour } });
  if (recent >= MAX_PER_HOUR) throw new AppError(429, "You have sent several messages already. Please try again in an hour.");

  await ContactMessage.create(data);
  res.status(201).json(reply);
}

// GET /api/contact (admin)
export async function listContactMessages(req: Request, res: Response) {
  const q = listContactQuerySchema.parse(req.query);
  const filter = q.status ? { isRead: q.status === "read" } : {};

  const [messages, total, unread] = await Promise.all([
    ContactMessage.find(filter)
      .sort({ createdAt: -1, _id: 1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit),
    ContactMessage.countDocuments(filter),
    ContactMessage.countDocuments({ isRead: false }),
  ]);

  res.json({
    success: true,
    data: messages,
    meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit), unread },
  });
}

// PATCH /api/contact/:id (admin): mark as read or unread
export async function updateContactMessage(req: Request, res: Response) {
  const { isRead } = req.body as UpdateContactInput;
  const message = await ContactMessage.findByIdAndUpdate(req.params.id, { isRead }, { returnDocument: "after" });
  if (!message) throw new AppError(404, "Message not found");
  res.json({ success: true, message: isRead ? "Marked as read" : "Marked as unread", data: message });
}

// DELETE /api/contact/:id (admin)
export async function deleteContactMessage(req: Request, res: Response) {
  const message = await ContactMessage.findByIdAndDelete(req.params.id);
  if (!message) throw new AppError(404, "Message not found");
  res.json({ success: true, message: "Message deleted" });
}
