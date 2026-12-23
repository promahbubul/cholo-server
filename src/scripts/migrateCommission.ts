// One-time fix for bookings made before commission existed.
// They have no commissionPercent / commissionAmount / ownerEarning yet, and saving
// such a booking would fail ("required"). This fills them in with today's rate.
// Completed bookings also get completedAt (we use updatedAt: the last change was
// most likely "completed").
// Run: pnpm migrate:commission. Safe to run again: it only touches bookings without the fields.
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { Booking } from "../models/booking.model.js";
import { getCommissionPercent } from "../services/settings.js";
import { splitPrice } from "../utils/commission.js";

await connectDB();

const commissionPercent = await getCommissionPercent();
// .lean(): plain objects. These documents do not match the new schema yet,
// so we read them raw and write with updateOne instead of save().
const old = await Booking.find({ commissionPercent: { $exists: false } }).lean();

for (const b of old) {
  await Booking.updateOne(
    { _id: b._id },
    {
      $set: {
        commissionPercent,
        ...splitPrice(b.totalPrice, commissionPercent),
        ...(b.status === "completed" && !b.completedAt && { completedAt: b.updatedAt }),
      },
    }
  );
}

console.log(`✅ ${old.length} booking(s) updated with a ${commissionPercent}% commission`);
await mongoose.disconnect();
