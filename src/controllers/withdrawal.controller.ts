import type { Request, Response } from "express";
import { Withdrawal } from "../models/withdrawal.model.js";
import { AppError } from "../utils/AppError.js";
import { getOwnerBalance } from "../services/wallet.js";
import { getCommissionPercent } from "../services/settings.js";
import {
  listWithdrawalsQuerySchema,
  type CreateWithdrawalInput,
  type ProcessWithdrawalInput,
} from "../validations/withdrawal.validation.js";

// GET /api/withdrawals/balance (owner): the numbers on the owner's Earnings page
export async function getMyBalance(req: Request, res: Response) {
  const [balance, commissionPercent] = await Promise.all([getOwnerBalance(req.user!.id), getCommissionPercent()]);
  res.json({ success: true, data: { ...balance, commissionPercent } });
}

// POST /api/withdrawals (owner): ask for the whole available balance
export async function createWithdrawal(req: Request, res: Response) {
  const ownerId = req.user!.id;
  const body = req.body as CreateWithdrawalInput;

  const alreadyPending = new AppError(400, "You already have a pending withdrawal. Wait until the admin handles it.");

  // The usual case: a quick check with a friendly message
  if (await Withdrawal.exists({ owner: ownerId, status: "pending" })) throw alreadyPending;

  const { available } = await getOwnerBalance(ownerId);
  if (available <= 0) throw new AppError(400, "You have no money to withdraw yet");

  // The rare case: two requests at the same moment both pass the check above.
  // The unique index in the model lets only one of them be saved; the other
  // fails with MongoDB's duplicate key error (code 11000).
  let withdrawal;
  try {
    withdrawal = await Withdrawal.create({
      ...body,
      owner: ownerId,
      amount: available, // decided by the server, never by the client
    });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw alreadyPending;
    throw error;
  }

  res.status(201).json({ success: true, message: "Withdrawal requested", data: withdrawal });
}

// Shared by the owner's history and the admin's list
async function sendWithdrawalList(req: Request, res: Response, baseFilter: Record<string, unknown>) {
  const q = listWithdrawalsQuerySchema.parse(req.query);
  const filter = { ...baseFilter, ...(q.status && { status: q.status }) };

  const [withdrawals, total] = await Promise.all([
    Withdrawal.find(filter)
      .sort({ createdAt: -1, _id: 1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .populate("owner", "name email photo"),
    Withdrawal.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: withdrawals,
    meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  });
}

// GET /api/withdrawals/my (owner)
export async function getMyWithdrawals(req: Request, res: Response) {
  await sendWithdrawalList(req, res, { owner: req.user!.id });
}

// GET /api/withdrawals (admin)
export async function getAllWithdrawals(req: Request, res: Response) {
  await sendWithdrawalList(req, res, {});
}

// PATCH /api/withdrawals/:id (admin): mark it completed (money sent) or rejected
export async function processWithdrawal(req: Request, res: Response) {
  const { status, note } = req.body as ProcessWithdrawalInput;

  // One atomic step: "find it ONLY if still pending, and change it". If two admins click
  // at the same moment, only the first matches; the second gets null.
  const withdrawal = await Withdrawal.findOneAndUpdate(
    { _id: req.params.id, status: "pending" },
    { status, adminNote: note ?? "", processedAt: new Date(), processedBy: req.user!.id },
    { returnDocument: "after" }
  ).populate("owner", "name email photo");

  if (!withdrawal) {
    const exists = await Withdrawal.exists({ _id: req.params.id });
    throw exists ? new AppError(400, "This withdrawal was already handled") : new AppError(404, "Withdrawal not found");
  }

  res.json({
    success: true,
    message: status === "completed" ? "Marked as paid" : "Rejected, the money is back in the owner's balance",
    data: withdrawal,
  });
}
