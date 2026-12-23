import { Schema, model, type InferSchemaType, type QueryFilter } from "mongoose";

// pending → paid → approved → completed, or cancelled along the way
export const BOOKING_STATUSES = ["pending", "paid", "approved", "completed", "cancelled"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

// How long an unpaid booking holds its dates (like a cinema seat held while you pay)
export const PENDING_HOLD_MINUTES = 30;

const bookingSchema = new Schema(
  {
    vehicle: { type: Schema.Types.ObjectId, ref: "Vehicle", required: true },
    customer: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    // Copied from the vehicle, so "all bookings of my vehicles" is one simple query
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true }, // inclusive: the vehicle is busy on this day too
    totalDays: { type: Number, required: true },
    // Price saved at booking time: if the owner raises the price later,
    // this booking still costs what the customer agreed to.
    pricePerDay: { type: Number, required: true },
    totalPrice: { type: Number, required: true },
    // The commission rate when the booking was made, saved like the price: if the admin
    // changes the rate later, this booking keeps the split the owner was shown.
    commissionPercent: { type: Number, required: true },
    commissionAmount: { type: Number, required: true }, // the company's share
    ownerEarning: { type: Number, required: true }, // totalPrice - commissionAmount
    status: { type: String, enum: BOOKING_STATUSES, default: "pending" },
    // When the owner marked it completed. The owner's earning becomes withdrawable then.
    completedAt: { type: Date },
  },
  { timestamps: true }
);

// The double-booking check searches by vehicle and dates, so index exactly that
bookingSchema.index({ vehicle: 1, startDate: 1, endDate: 1 });

// Which bookings "hold" their dates right now?
// - paid and approved bookings: always
// - pending bookings: only during the first 30 minutes, so an unpaid booking
//   cannot block a vehicle forever
export function datesHeldFilter(): QueryFilter<IBooking> {
  const holdStartedAfter = new Date(Date.now() - PENDING_HOLD_MINUTES * 60 * 1000);
  return {
    $or: [
      { status: { $in: ["paid", "approved"] } },
      { status: "pending", createdAt: { $gte: holdStartedAfter } },
    ],
  };
}

// Is this pending booking still inside its 30-minute hold?
export function isHoldActive(createdAt: Date) {
  return createdAt.getTime() >= Date.now() - PENDING_HOLD_MINUTES * 60 * 1000;
}

export type IBooking =InferSchemaType<typeof bookingSchema>;
export const Booking = model("Booking", bookingSchema);
