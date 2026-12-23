import type { Types } from "mongoose";
import { Payment } from "../models/payment.model.js";
import { initiateRefund, queryRefund } from "./sslcommerz.js";

// When a customer cancels their own paid booking, Cholo keeps this share.
// In every other case (owner declines, admin cancels, dates taken) the refund is full.
export const CUSTOMER_CANCEL_FEE_PERCENT = 2;

// Don't ask SSLCommerz about the same refund more often than this
const CHECK_EVERY_MS = 2 * 60 * 1000;

// ───────────────────────── Start a refund ─────────────────────────

// Send a payment's money back through SSLCommerz.
// Never throws: a cancellation must succeed even if the gateway is down. A refund that
// could not start is saved as "failed", and the admin can retry it from Payments.
export async function startRefund(paymentId: Types.ObjectId | string, opts: { chargePercent: number; reason: string }) {
  // 1. CLAIM the payment in one atomic step: "set processing ONLY IF no refund started yet".
  //    If two requests try at once, only one matches; the other gets null and stops here.
  //    So the same payment can never be refunded twice.
  const stuckBefore = new Date(Date.now() - 5 * 60 * 1000);
  const payment = await Payment.findOneAndUpdate(
    {
      _id: paymentId,
      status: "success",
      $or: [
        { refundStatus: { $in: ["none", "failed"] } },
        { refundStatus: { $exists: false } }, // paid before refunds existed
        // Claimed but SSLCommerz never answered (e.g. the server restarted mid-way)
        { refundStatus: "processing", refundRefId: { $exists: false }, refundInitiatedAt: { $lt: stuckBefore } },
      ],
    },
    { $set: { refundStatus: "processing", refundError: "", refundInitiatedAt: new Date() } },
    { returnDocument: "after" }
  );
  if (!payment) return null; // already refunding or refunded, or not a successful payment

  // 2. Work out the split. A retry keeps the split of the first attempt.
  if (!payment.refundAmount) {
    const charge = Math.round((payment.amount * opts.chargePercent) / 100);
    payment.refundCharge = charge;
    payment.refundAmount = payment.amount - charge;
    payment.note = opts.reason;
  }

  // 3. Ask SSLCommerz to send the money back
  try {
    const result = await initiateRefund({
      bankTranId: payment.bankTranId!,
      amount: payment.refundAmount,
      remarks: opts.reason,
      refeId: payment.tranId,
    });
    if (result.ok) payment.refundRefId = result.refundRefId;
    else {
      payment.refundStatus = "failed";
      payment.refundError = result.error;
    }
  } catch (error) {
    payment.refundStatus = "failed";
    payment.refundError = error instanceof Error ? error.message : "Could not reach SSLCommerz";
  }

  await payment.save();
  return payment;
}

// Refund the successful payment of a booking, if it has one
export async function refundBooking(bookingId: Types.ObjectId, opts: { chargePercent: number; reason: string }) {
  const payment = await Payment.findOne({ booking: bookingId, status: "success" }).select("_id");
  return payment ? startRefund(payment._id, opts) : null;
}

// ───────────────────────── Check how it is going ─────────────────────────

// Ask SSLCommerz about one refund that is still processing, and save the answer
export async function checkRefund(paymentId: Types.ObjectId | string) {
  const payment = await Payment.findById(paymentId);
  if (!payment || payment.refundStatus !== "processing" || !payment.refundRefId) return payment;

  const status = await queryRefund(payment.refundRefId);
  payment.refundCheckedAt = new Date();
  if (status === "refunded") {
    payment.refundStatus = "refunded";
    payment.refundedAt = new Date();
  } else if (status === "failed") {
    payment.refundStatus = "failed";
    payment.refundError = "SSLCommerz could not complete the refund";
  }
  await payment.save();
  return payment;
}

// Called when someone opens a list that shows refunds. There is no background job
// (a free server may be asleep), so we check "processing" refunds when people look at them.
// At most once every 2 minutes per refund, and a slow gateway never breaks the page.
export async function refreshProcessingRefunds(filter: Record<string, unknown> = {}) {
  const due = await Payment.find({
    ...filter,
    refundStatus: "processing",
    refundRefId: { $exists: true },
    $or: [{ refundCheckedAt: { $exists: false } }, { refundCheckedAt: { $lt: new Date(Date.now() - CHECK_EVERY_MS) } }],
  })
    .select("_id")
    .limit(20);

  await Promise.allSettled(due.map((p) => checkRefund(p._id)));
}
