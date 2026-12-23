import type { Request, Response } from "express";
import crypto from "node:crypto";
import { Payment } from "../models/payment.model.js";
import { Booking, isHoldActive } from "../models/booking.model.js";
import { Vehicle } from "../models/vehicle.model.js";
import { User } from "../models/user.model.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { createPaymentSession, validatePayment } from "../services/sslcommerz.js";
import { assertDatesFree, withVehicleLock } from "../services/booking.service.js";
import { startRefund, refundBooking, refreshProcessingRefunds, checkRefund } from "../services/refund.js";
import { listPaymentsQuerySchema, type InitPaymentInput } from "../validations/payment.validation.js";

// ───────────────────────── Start a payment ─────────────────────────

// POST /api/payments/init (customer)
export async function initPayment(req: Request, res: Response) {
  const { bookingId } = req.body as InitPaymentInput;

  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError(404, "Booking not found");
  if (booking.customer.toString() !== req.user!.id) throw new AppError(403, "This booking is not yours");
  if (booking.status !== "pending") throw new AppError(400, `This booking is already ${booking.status}`);
  if (!isHoldActive(booking.createdAt)) {
    throw new AppError(400, "This booking expired because it was not paid in time. Please book again.");
  }

  const [vehicle, customer] = await Promise.all([
    Vehicle.findById(booking.vehicle).select("title"),
    User.findById(req.user!.id).select("name email"),
  ]);

  // Our own unique id for this attempt, e.g. "CHOLO-1a2b3c4d5e6f7a8b" (SSLCommerz allows max 30 chars)
  const tranId = `CHOLO-${crypto.randomBytes(8).toString("hex")}`;

  const payment = await Payment.create({
    booking: booking._id,
    customer: booking.customer,
    amount: booking.totalPrice, // from OUR database, never from the client
    tranId,
  });

  try {
    const url = await createPaymentSession({
      tranId,
      amount: payment.amount,
      productName: `${vehicle?.title ?? "Vehicle"} (${booking.totalDays} days)`,
      customerName: customer?.name ?? "Customer",
      customerEmail: customer?.email ?? "customer@example.com",
    });
    // The client does: window.location.href = url
    res.json({ success: true, data: { url } });
  } catch (error) {
    payment.status = "failed";
    payment.note = "Could not open the payment page";
    await payment.save();
    throw error;
  }
}

// ───────────────────────── Confirm a payment ─────────────────────────

type ConfirmResult = { ok: boolean; bookingId?: string; reason?: string };

// Used by both the browser redirect (/success) and the server-to-server IPN.
// Both may arrive for the same payment, so it must be safe to run twice (idempotent).
async function confirmPayment(tranId: string, valId: string): Promise<ConfirmResult> {
  const payment = await Payment.findOne({ tranId });
  if (!payment) return { ok: false, reason: "unknown_transaction" };

  const bookingId = payment.booking.toString();
  if (payment.status === "success") return { ok: true, bookingId }; // already handled

  // Ask SSLCommerz directly: is this a real payment, for this transaction, for this amount?
  const v = await validatePayment(valId);
  const isValid =
    (v.status === "VALID" || v.status === "VALIDATED") &&
    v.tran_id === tranId &&
    Number(v.amount) === payment.amount &&
    v.currency === payment.currency;

  if (!isValid) {
    payment.status = "failed";
    payment.note = `Validation failed (${v.status ?? "no status"})`;
    await payment.save();
    return { ok: false, bookingId, reason: "validation_failed" };
  }

  // The money is real. Record it first, whatever happens to the booking.
  payment.status = "success";
  payment.valId = valId;
  payment.bankTranId = v.bank_tran_id;
  payment.cardType = v.card_type;
  payment.paidAt = new Date();

  const booking = await Booking.findById(payment.booking);
  if (!booking || booking.status !== "pending") {
    // e.g. the owner cancelled the booking while the customer was on the payment page
    await payment.save();
    // Not the customer's fault: full refund, at once
    await startRefund(payment._id, { chargePercent: 0, reason: "Booking was no longer open when the payment arrived" });
    return { ok: false, bookingId, reason: "booking_not_pending" };
  }

  try {
    // The 30-minute hold may have run out while the customer was paying, and someone else
    // may have booked the same dates. Check again, under the same lock as new bookings.
    await withVehicleLock(booking.vehicle, async (session) => {
      await assertDatesFree(booking.vehicle, booking.startDate, booking.endDate, session, booking._id);
      booking.status = "paid";
      await booking.save({ session });
      await payment.save({ session });
    });
    return { ok: true, bookingId };
  } catch (error) {
    if (!(error instanceof AppError && error.statusCode === 409)) throw error;
    booking.status = "cancelled";
    await Promise.all([booking.save(), payment.save()]);
    await refundBooking(booking._id, { chargePercent: 0, reason: "Dates were booked by someone else while paying" });
    return { ok: false, bookingId, reason: "dates_taken" };
  }
}

// ───────────────────────── SSLCommerz callbacks ─────────────────────────
// SSLCommerz sends the customer's BROWSER here with a form POST, from its own domain.
// So there is no auth cookie to rely on: we identify the payment by tran_id instead,
// and we prove it is real with the validation API, not by trusting this request.

function redirectToClient(res: Response, page: "success" | "failed" | "cancelled", r: Omit<ConfirmResult, "ok">) {
  const query = new URLSearchParams();
  if (r.bookingId) query.set("bookingId", r.bookingId);
  if (r.reason) query.set("reason", r.reason);
  // 303 tells the browser to follow the redirect with GET (the callback was a POST)
  res.redirect(303, `${env.CLIENT_URL}/payment/${page}?${query}`);
}

function readCallback(req: Request) {
  const body = (req.body ?? {}) as Record<string, unknown>;
  return {
    tranId: typeof body.tran_id === "string" ? body.tran_id : "",
    valId: typeof body.val_id === "string" ? body.val_id : "",
  };
}

// POST /api/payments/success
export async function paymentSuccess(req: Request, res: Response) {
  const { tranId, valId } = readCallback(req);
  if (!tranId || !valId) return redirectToClient(res, "failed", { reason: "missing_data" });

  // The customer's browser is waiting on this request. If something breaks (e.g. SSLCommerz's
  // validation API is down), send them to the "failed" page, not to a raw JSON error.
  // The payment stays "initiated", so the IPN can still confirm it later.
  let result: ConfirmResult;
  try {
    result = await confirmPayment(tranId, valId);
  } catch (error) {
    console.error("💥 Could not confirm payment:", error);
    result = { ok: false, reason: "verify_error" };
  }

  const { ok, ...rest } = result;
  redirectToClient(res, ok ? "success" : "failed", rest);
}

// POST /api/payments/fail and /api/payments/cancel
// The booking stays pending, so the customer can try again while the hold lasts.
async function markAttempt(req: Request, status: "failed" | "cancelled") {
  const { tranId } = readCallback(req);
  const payment = await Payment.findOne({ tranId });
  // Only touch an attempt that is still open. A finished payment is never changed by this
  // (unverified) request.
  if (payment?.status === "initiated") {
    payment.status = status;
    await payment.save();
  }
  return payment?.booking.toString();
}

export async function paymentFail(req: Request, res: Response) {
  const bookingId = await markAttempt(req, "failed");
  redirectToClient(res, "failed", { bookingId, reason: "payment_failed" });
}

export async function paymentCancel(req: Request, res: Response) {
  const bookingId = await markAttempt(req, "cancelled");
  redirectToClient(res, "cancelled", { bookingId });
}

// POST /api/payments/ipn: SSLCommerz's server calls our server directly.
// Useful when the customer closes the tab before being redirected to /success.
// (It cannot reach localhost, so it only works once the server is deployed.)
export async function paymentIpn(req: Request, res: Response) {
  const { tranId, valId } = readCallback(req);
  if (tranId && valId) await confirmPayment(tranId, valId);
  res.json({ success: true });
}

// ───────────────────────── Payment history ─────────────────────────

async function sendPaymentList(req: Request, res: Response, baseFilter: Record<string, unknown>) {
  const q = listPaymentsQuerySchema.parse(req.query);
  // Refunds still "processing": ask SSLCommerz how they are going before we show them
  await refreshProcessingRefunds(baseFilter);
  const filter = { ...baseFilter, ...(q.status && { status: q.status }) };

  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .sort({ createdAt: -1, _id: 1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .populate("customer", "name email")
      .populate({
        path: "booking",
        select: "startDate endDate totalDays status vehicle",
        populate: { path: "vehicle", select: "title" }, // booking → vehicle, two levels deep
      }),
    Payment.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: payments,
    meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  });
}

// GET /api/payments/my (customer)
export async function getMyPayments(req: Request, res: Response) {
  await sendPaymentList(req, res, { customer: req.user!.id });
}

// GET /api/payments (admin): every payment
export async function getAllPayments(req: Request, res: Response) {
  await sendPaymentList(req, res, {});
}

// ───────────────────────── Refund actions (admin) ─────────────────────────

const PAYMENT_POPULATE = [
  { path: "customer", select: "name email" },
  { path: "booking", select: "startDate endDate totalDays status vehicle", populate: { path: "vehicle", select: "title" } },
];

// POST /api/payments/:id/refund/check: ask SSLCommerz now, instead of waiting
export async function checkRefundNow(req: Request, res: Response) {
  const payment = await checkRefund(req.params.id as string);
  if (!payment) throw new AppError(404, "Payment not found");
  if (payment.refundStatus === "none") throw new AppError(400, "This payment has no refund");
  await payment.populate(PAYMENT_POPULATE);
  res.json({ success: true, message: `Refund is ${payment.refundStatus}`, data: payment });
}

// POST /api/payments/:id/refund/retry: try again a refund that failed to start.
// Only "failed" ones: the system already decided this money must go back, so the admin
// cannot refund an active booking from here by mistake.
export async function retryRefund(req: Request, res: Response) {
  const existing = await Payment.findById(req.params.id).select("refundStatus");
  if (!existing) throw new AppError(404, "Payment not found");
  if (existing.refundStatus !== "failed") throw new AppError(400, "Only a failed refund can be retried");

  // The split (and the fee, if any) from the first attempt is kept
  const payment = await startRefund(existing._id, { chargePercent: 0, reason: "Refund retried by admin" });
  if (!payment) throw new AppError(400, "This refund is already being processed");
  // The failure is already saved on the payment; tell the admin as an error
  if (payment.refundStatus === "failed") throw new AppError(502, `SSLCommerz still refused: ${payment.refundError}`);
  await payment.populate(PAYMENT_POPULATE);
  res.json({ success: true, message: "Refund started again", data: payment });
}
