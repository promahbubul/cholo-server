import mongoose, { type ClientSession, type Types } from "mongoose";
import { Booking, datesHeldFilter } from "../models/booking.model.js";
import { Vehicle } from "../models/vehicle.model.js";
import { AppError } from "../utils/AppError.js";

// The "no double booking" rule. Used when creating a booking, when changing its dates,
// and once more when a payment arrives (the 30-minute hold may have run out meanwhile).

// Two date ranges overlap when each one starts before (or on the day) the other ends.
//   existing: 10 ──── 15
//   new:           13 ──── 18   → 10 <= 18 and 15 >= 13 → overlap
export async function assertDatesFree(
  vehicleId: Types.ObjectId,
  start: Date,
  end: Date,
  session: ClientSession,
  ignoreBookingId?: Types.ObjectId // when re-checking a booking, do not compare it with itself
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
export async function withVehicleLock<T>(
  vehicleId: Types.ObjectId,
  work: (session: ClientSession) => Promise<T>
) {
  let result!: T;
  await mongoose.connection.transaction(async (session) => {
    await Vehicle.updateOne({ _id: vehicleId }, { $inc: { bookingLock: 1 } }, { session });
    result = await work(session);
  });
  return result;
}
