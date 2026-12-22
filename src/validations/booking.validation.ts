import { z } from "zod";
import { BOOKING_STATUSES } from "../models/booking.model.js";
import { todayInDhaka, toDate, countDays } from "../utils/dates.js";

export const MAX_BOOKING_DAYS = 30;

const ymd = z.iso.date("Date must be in YYYY-MM-DD format"); // e.g. "2026-12-25"
const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

// "YYYY-MM-DD" strings can be compared as plain text: "2026-12-25" < "2026-12-27"
const dateRange = z
  .object({ startDate: ymd, endDate: ymd })
  .refine((d) => d.startDate >= todayInDhaka(), {
    message: "Start date cannot be in the past",
    path: ["startDate"],
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "End date cannot be before the start date",
    path: ["endDate"],
  })
  .refine((d) => countDays(toDate(d.startDate), toDate(d.endDate)) <= MAX_BOOKING_DAYS, {
    message: `You can book at most ${MAX_BOOKING_DAYS} days at a time`,
    path: ["endDate"],
  });

// POST /api/bookings
export const createBookingSchema = z.intersection(z.object({ vehicleId: objectId }), dateRange);

// PATCH /api/bookings/:id (change the dates of a pending booking)
export const updateBookingDatesSchema = dateRange;

// PATCH /api/bookings/:id/status
// "paid" is not here on purpose: only the payment step (after the gateway confirms) sets it.
export const updateStatusSchema = z.object({
  status: z.enum(["approved", "completed", "cancelled"]),
});

// GET /api/bookings/my, /owner, / (admin)
export const listBookingsQuerySchema = z.object({
  status: z.enum(BOOKING_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type UpdateBookingDatesInput = z.infer<typeof updateBookingDatesSchema>;
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;
