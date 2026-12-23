import { z } from "zod";
import { WITHDRAW_STATUSES } from "../models/withdrawal.model.js";
import { MAX_COMMISSION_PERCENT } from "../models/setting.model.js";
import { pagination } from "./common.js";

const accountName = z.string("Enter the name on the account").trim().min(2, "Enter the name on the account").max(60);
// Bangladeshi mobile number: 11 digits, starting 013-019, e.g. 01712345678
const mobile = z.string("Enter the mobile number").trim().regex(/^01[3-9]\d{8}$/, "Enter an 11-digit mobile number, e.g. 01712345678");

// POST /api/withdrawals (owner). No amount field: the server always pays out the whole
// balance, so the client cannot ask for more than the owner has.
// A discriminated union: the "method" field decides which other fields are required.
export const createWithdrawalSchema = z.discriminatedUnion("method", [
  z.object({ method: z.literal("bkash"), accountName, accountNumber: mobile }),
  z.object({ method: z.literal("nagad"), accountName, accountNumber: mobile }),
  z.object({
    method: z.literal("bank"),
    accountName,
    bankName: z.string("Enter the bank name").trim().min(2, "Enter the bank name").max(80),
    accountNumber: z.string("Enter the account number").trim().regex(/^\d{6,20}$/, "Account number must be 6 to 20 digits"),
  }),
], "Choose bKash, Nagad or bank");

// PATCH /api/withdrawals/:id (admin)
export const processWithdrawalSchema = z
  .object({
    status: z.enum(["completed", "rejected"]),
    note: z.string().trim().max(300).optional(),
  })
  // The owner needs to know what to fix, e.g. "wrong bKash number"
  .refine((d) => d.status !== "rejected" || (d.note?.length ?? 0) >= 3, {
    message: "Write why you reject it",
    path: ["note"],
  });

// GET /api/withdrawals/my and /api/withdrawals (admin)
export const listWithdrawalsQuerySchema = z.object({
  status: z.enum(WITHDRAW_STATUSES).optional(),
  ...pagination,
});

// PATCH /api/settings (admin)
export const updateSettingsSchema = z.object({
  commissionPercent: z
    .number("Enter a number")
    .int("Use a whole number, e.g. 10")
    .min(0)
    .max(MAX_COMMISSION_PERCENT, `Commission cannot be more than ${MAX_COMMISSION_PERCENT}%`),
});

export type CreateWithdrawalInput = z.infer<typeof createWithdrawalSchema>;
export type ProcessWithdrawalInput = z.infer<typeof processWithdrawalSchema>;
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
