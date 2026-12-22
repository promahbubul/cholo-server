import { z } from "zod";
import { PAYMENT_STATUSES } from "../models/payment.model.js";
import { objectId, pagination } from "./common.js";

// POST /api/payments/init. Only the booking id: the amount comes from the booking
// in our database, never from the client.
export const initPaymentSchema = z.object({ bookingId: objectId });

// GET /api/payments/my and /api/payments (admin)
export const listPaymentsQuerySchema = z.object({
  status: z.enum(PAYMENT_STATUSES).optional(),
  ...pagination,
});

export type InitPaymentInput = z.infer<typeof initPaymentSchema>;
