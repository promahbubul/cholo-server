import type { Request, Response } from "express";
import mongoose, { type ClientSession, type Types } from "mongoose";
import { Booking, datesHeldFilter, type BookingStatus } from "../models/booking.model.js";
import { Vehicle } from "../models/vehicle.model.js";
import type { UserRole } from "../models/user.model.js";
import { AppError } from "../utils/AppError.js";
import { toDate, toYmd, countDays, todayInDhaka } from "../utils/dates.js";
import {
  listBookingsQuerySchema,
  type CreateBookingInput,
  type UpdateBookingDatesInput,
  type UpdateStatusInput,
} from "../validations/booking.validation.js";

type AuthUser = NonNullable<Request["user"]>;

// ───────────────────────── The "no double booking" rule ─────────────────────────

// Two date ranges overlap when each one starts before (or on the day) the other ends.
//   existing: 10 ──── 15
//   new:           13 ──── 18   → 10 <= 18 and 15 >= 13 → overlap
async function assertDatesFree(
  vehicleId: Types.ObjectId,
  start: Date,
  end: Date,
  session: ClientSession,
  ignoreBookingId?: Types.ObjectId // when editing a booking, do not compare it with itself
) {
  const clash = await Booking.exists({
    vehicle: vehicleId,
    startDate: { $lte: end },
    endDate: { $gte: start },
    ...datesHeldFilter(),
    ...(ignoreBookingId && { _id: { $ne: ignoreBookingId } }),
  }).session(session);

  if (clash) throw new AppError(409, "This vehicle is already booked for some of these dates");
}

// Check-then-save has a race: two customers click "Book" at the same moment, both checks
// see no clash, both save. To stop that, each booking first writes to the vehicle document
// inside a transaction. MongoDB lets only one transaction write a document at a time, so the
// second one fails with a write conflict, is retried automatically, and then sees the clash.
async function withVehicleLock<T>(vehicleId: Types.ObjectId, work: (s: ClientSession) => Promise<T>) {
  let result!: T;
  await mongoose.connection.transaction(async (session) => {
    await Vehicle.updateOne({ _id: vehicleId }, { $inc: { bookingLock: 1 } }, { session });
    result = await work(session);
  });
  return result;
}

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
      .populate("customer", "name email photo"),
    Booking.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: bookings,
    meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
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
          totalPrice: totalDays * vehicle.pricePerDay, // calculated on the server, never sent by the client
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

  const { startDate, endDate } = req.body as UpdateBookingDatesInput;
  const start = toDate(startDate);
  const end = toDate(endDate);

  const updated = await withVehicleLock(booking.vehicle, async (session) => {
    await assertDatesFree(booking.vehicle, start, end, session, booking._id);
    booking.startDate = start;
    booking.endDate = end;
    booking.totalDays = countDays(start, end);
    booking.totalPrice = booking.totalDays * booking.pricePerDay;
    return booking.save({ session });
  });

  res.json({ success: true, message: "Booking dates updated", data: updated });
}

// Who may move a booking from one status to another.
// Anything not in this list is refused, e.g. cancelling a completed booking.
const STATUS_RULES: { from: BookingStatus; to: BookingStatus; roles: UserRole[] }[] = [
  { from: "pending", to: "cancelled", roles: ["customer", "owner", "admin"] },
  { from: "paid", to: "approved", roles: ["owner"] },
  { from: "paid", to: "cancelled", roles: ["owner", "admin"] }, // the owner declines
  { from: "approved", to: "completed", roles: ["owner"] },
  { from: "approved", to: "cancelled", roles: ["admin"] },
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

  booking.status = nextStatus;
  await booking.save();
  res.json({ success: true, message: `Booking ${nextStatus}`, data: booking });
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

  await booking.deleteOne();
  res.json({ success: true, message: "Booking deleted" });
}
