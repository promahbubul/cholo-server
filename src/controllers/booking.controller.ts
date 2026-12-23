import type { Request, Response } from "express";
import { Booking, datesHeldFilter, isHoldActive, type BookingStatus } from "../models/booking.model.js";
import { Payment } from "../models/payment.model.js";
import { Vehicle } from "../models/vehicle.model.js";
import type { UserRole } from "../models/user.model.js";
import { AppError } from "../utils/AppError.js";
import { toDate, toYmd, countDays, todayInDhaka } from "../utils/dates.js";
import { assertDatesFree, withVehicleLock } from "../services/booking.service.js";
import { getCommissionPercent } from "../services/settings.js";
import { refundBooking, refreshProcessingRefunds, CUSTOMER_CANCEL_FEE_PERCENT } from "../services/refund.js";
import { splitPrice } from "../utils/commission.js";
import {
  listBookingsQuerySchema,
  type CreateBookingInput,
  type UpdateBookingDatesInput,
  type UpdateStatusInput,
} from "../validations/booking.validation.js";

type AuthUser = NonNullable<Request["user"]>;

// ───────────────────────── Helpers ─────────────────────────

// Load a booking and make sure this user is part of it:
// its customer, the owner of its vehicle, or an admin.
async function findBookingFor(bookingId: string, user: AuthUser) {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError(404, "Booking not found");

  const isCustomer = booking.customer.toString() === user.id;
  const isOwner = booking.owner.toString() === user.id;
  if (!isCustomer && !isOwner && user.role !== "admin") {
    throw new AppError(403, "This booking is not yours");
  }
  return booking;
}

// Shared by the three history lists: customer's, owner's and admin's
async function sendBookingList(req: Request, res: Response, baseFilter: Record<string, unknown>) {
  const q = listBookingsQuerySchema.parse(req.query);
  const filter = { ...baseFilter, ...(q.status && { status: q.status }) };

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .sort({ createdAt: -1, _id: 1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .populate("vehicle", "title type images location")
      .populate("customer", "name email photo")
      .populate("owner", "name email photo"), // the admin list shows whose vehicle it is
    Booking.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: await withRefundInfo(bookings),
    meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  });
}

// A cancelled booking that was paid has a refund. Put its status on the booking, so the
// customer sees "Refund processing" / "Refunded" right on their booking card.
async function withRefundInfo(bookings: InstanceType<typeof Booking>[]) {
  const cancelledIds = bookings.filter((b) => b.status === "cancelled").map((b) => b._id);
  if (cancelledIds.length === 0) return bookings;

  const onPage = { booking: { $in: cancelledIds } };
  await refreshProcessingRefunds(onPage); // ask SSLCommerz about refunds still on the way
  const payments = await Payment.find({ ...onPage, status: "success", refundStatus: { $in: ["processing", "refunded", "failed"] } }).select(
    "booking amount refundStatus refundAmount refundCharge refundedAt"
  );
  const byBooking = new Map(payments.map((p) => [String(p.booking), p]));

  return bookings.map((b) => {
    const p = byBooking.get(String(b._id));
    if (!p) return b;
    return {
      ...b.toObject(),
      refund: {
        status: p.refundStatus,
        paid: p.amount,
        amount: p.refundAmount,
        charge: p.refundCharge,
        refundedAt: p.refundedAt,
      },
    };
  });
}

// ───────────────────────── Create & read ─────────────────────────

// POST /api/bookings (customer)
export async function createBooking(req: Request, res: Response) {
  const { vehicleId, startDate, endDate } = req.body as CreateBookingInput;

  const vehicle = await Vehicle.findById(vehicleId);
  if (!vehicle || !vehicle.isAvailable) throw new AppError(404, "Vehicle not found or not available");

  const start = toDate(startDate);
  const end = toDate(endDate);
  const totalDays = countDays(start, end);
  const totalPrice = totalDays * vehicle.pricePerDay; // calculated on the server, never sent by the client
  const commissionPercent = await getCommissionPercent(); // today's rate, saved on the booking

  const booking = await withVehicleLock(vehicle._id, async (session) => {
    await assertDatesFree(vehicle._id, start, end, session);
    const [created] = await Booking.create(
      [
        {
          vehicle: vehicle._id,
          customer: req.user!.id,
          owner: vehicle.owner,
          startDate: start,
          endDate: end,
          totalDays,
          pricePerDay: vehicle.pricePerDay,
          totalPrice,
          commissionPercent,
          ...splitPrice(totalPrice, commissionPercent), // commissionAmount and ownerEarning
        },
      ],
      { session } // create() needs an array when we pass options like session
    );
    return created!;
  });

  res.status(201).json({ success: true, message: "Booking created, please pay to confirm", data: booking });
}

// GET /api/bookings/vehicle/:vehicleId/booked-dates (public)
// The client uses this to grey out busy days in the date picker.
export async function getBookedDates(req: Request, res: Response) {
  const bookings = await Booking.find({
    vehicle: req.params.vehicleId,
    endDate: { $gte: toDate(todayInDhaka()) }, // past bookings do not matter
    ...datesHeldFilter(),
  }).select("startDate endDate");

  res.json({
    success: true,
    data: bookings.map((b) => ({ startDate: toYmd(b.startDate), endDate: toYmd(b.endDate) })),
  });
}

// GET /api/bookings/my (customer)
export async function getMyBookings(req: Request, res: Response) {
  await sendBookingList(req, res, { customer: req.user!.id });
}

// GET /api/bookings/owner (owner): bookings of the owner's vehicles
export async function getOwnerBookings(req: Request, res: Response) {
  await sendBookingList(req, res, { owner: req.user!.id });
}

// GET /api/bookings (admin): every booking
export async function getAllBookings(req: Request, res: Response) {
  await sendBookingList(req, res, {});
}

// GET /api/bookings/:id (its customer, its owner, or admin)
export async function getBooking(req: Request, res: Response) {
  await findBookingFor(req.params.id as string, req.user!);
  const booking = await Booking.findById(req.params.id)
    .populate("vehicle", "title type images location pricePerDay")
    .populate("customer", "name email photo")
    .populate("owner", "name email photo");
  res.json({ success: true, data: booking });
}

// ───────────────────────── Update & delete ─────────────────────────

// PATCH /api/bookings/:id (customer): change the dates while it is still unpaid
export async function updateBookingDates(req: Request, res: Response) {
  const booking = await findBookingFor(req.params.id as string, req.user!);
  if (booking.customer.toString() !== req.user!.id) throw new AppError(403, "Only the customer can change the dates");
  if (booking.status !== "pending") throw new AppError(400, "Only unpaid bookings can be changed");
  // After 30 minutes the booking no longer holds any dates and cannot be paid,
  // so new dates would not be held either. Refuse, instead of saying "updated".
  if (!isHoldActive(booking.createdAt)) {
    throw new AppError(400, "This booking expired because it was not paid in time. Please book again.");
  }

  const { startDate, endDate } = req.body as UpdateBookingDatesInput;
  const start = toDate(startDate);
  const end = toDate(endDate);

  const updated = await withVehicleLock(booking.vehicle, async (session) => {
    await assertDatesFree(booking.vehicle, start, end, session, booking._id);
    booking.startDate = start;
    booking.endDate = end;
    booking.totalDays = countDays(start, end);
    booking.totalPrice = booking.totalDays * booking.pricePerDay;
    // Same rate as when it was booked, only the price changed
    Object.assign(booking, splitPrice(booking.totalPrice, booking.commissionPercent));
    return booking.save({ session });
  });

  res.json({ success: true, message: "Booking dates updated", data: updated });
}

// Who may move a booking from one status to another.
// Anything not in this list is refused, e.g. cancelling a completed booking.
const STATUS_RULES: { from: BookingStatus; to: BookingStatus; roles: UserRole[] }[] = [
  { from: "pending", to: "cancelled", roles: ["customer", "owner", "admin"] },
  { from: "paid", to: "approved", roles: ["owner"] },
  // The owner declines, the admin cancels, or the customer changes their mind (before it starts)
  { from: "paid", to: "cancelled", roles: ["customer", "owner", "admin"] },
  { from: "approved", to: "completed", roles: ["owner"] },
  { from: "approved", to: "cancelled", roles: ["customer", "admin"] },
];

// PATCH /api/bookings/:id/status
export async function updateBookingStatus(req: Request, res: Response) {
  const user = req.user!;
  const booking = await findBookingFor(req.params.id as string, user);
  const { status: nextStatus } = req.body as UpdateStatusInput;

  // Act in the role you have in THIS booking. An owner of the vehicle acts as "owner",
  // the person who booked acts as "customer".
  const roleHere: UserRole =
    user.role === "admin" ? "admin" : booking.owner.toString() === user.id ? "owner" : "customer";

  const rule = STATUS_RULES.find((r) => r.from === booking.status && r.to === nextStatus);
  if (!rule) throw new AppError(400, `A ${booking.status} booking cannot become ${nextStatus}`);
  if (!rule.roles.includes(roleHere)) throw new AppError(403, `Only ${rule.roles.join(" or ")} can do this`);

  if (nextStatus === "completed" && toYmd(booking.startDate) > todayInDhaka()) {
    throw new AppError(400, "A booking cannot be completed before it starts");
  }

  const wasPaid = booking.status === "paid" || booking.status === "approved";
  // A customer may cancel a paid booking only before the rental starts
  if (wasPaid && nextStatus === "cancelled" && roleHere === "customer" && toYmd(booking.startDate) <= todayInDhaka()) {
    throw new AppError(400, "The rental has already started, so it cannot be cancelled");
  }

  booking.status = nextStatus;
  if (nextStatus === "completed") booking.completedAt = new Date(); // the owner's earning counts from now
  await booking.save();

  // Money was already taken: send it back through SSLCommerz right away.
  // The customer pays a small fee when THEY cancel; otherwise the refund is full.
  let message = `Booking ${nextStatus}`;
  if (wasPaid && nextStatus === "cancelled") {
    const refund = await refundBooking(booking._id, {
      chargePercent: roleHere === "customer" ? CUSTOMER_CANCEL_FEE_PERCENT : 0,
      reason: `Booking cancelled by ${roleHere} after payment`,
    });
    if (refund?.refundStatus === "processing") message += `. A refund of ৳${refund.refundAmount} has started.`;
    else if (refund?.refundStatus === "failed") message += ". The refund could not start yet; our team will retry it.";
  }

  res.json({ success: true, message, data: booking });
}

// DELETE /api/bookings/:id (customer or admin): remove an unpaid or cancelled booking
export async function deleteBooking(req: Request, res: Response) {
  const user = req.user!;
  const booking = await findBookingFor(req.params.id as string, user);

  const isCustomer = booking.customer.toString() === user.id;
  if (!isCustomer && user.role !== "admin") throw new AppError(403, "Only the customer can delete a booking");
  // Paid, approved and completed bookings are records of real money, so they stay
  if (!["pending", "cancelled"].includes(booking.status)) {
    throw new AppError(400, "Only pending or cancelled bookings can be deleted");
  }
  // A cancelled booking that was paid has a refund attached: keep it as a record too
  if (await Payment.exists({ booking: booking._id, status: "success" })) {
    throw new AppError(400, "This booking was paid, so it stays in your history with its refund");
  }

  await booking.deleteOne();
  res.json({ success: true, message: "Booking deleted" });
}
