import { Types } from "mongoose";
import { Booking } from "../models/booking.model.js";
import { Withdrawal } from "../models/withdrawal.model.js";

// An owner's money. The balance is never stored in a field: it is calculated from
// the bookings and withdrawals every time, like a bank statement. A stored number
// could drift out of step with the records; a calculated one cannot.
//
//   earned     = ownerEarning of COMPLETED bookings (the car came back, nothing to refund)
//   withdrawn  = completed withdrawals (money already sent)
//   pending    = the pending withdrawal (money on its way, no longer withdrawable)
//   available  = earned - withdrawn - pending
// A rejected withdrawal counts nowhere, so its money is simply available again.
export async function getOwnerBalance(ownerId: string) {
  // aggregate() does not turn strings into ObjectIds the way find() does
  const owner = new Types.ObjectId(ownerId);

  const [earnRows, withdrawRows] = await Promise.all([
    Booking.aggregate<{ earned: number; commission: number }>([
      { $match: { owner, status: "completed" } },
      { $group: { _id: null, earned: { $sum: "$ownerEarning" }, commission: { $sum: "$commissionAmount" } } },
    ]),
    Withdrawal.aggregate<{ _id: string; total: number }>([
      { $match: { owner, status: { $in: ["pending", "completed"] } } },
      { $group: { _id: "$status", total: { $sum: "$amount" } } },
    ]),
  ]);

  const earned = earnRows[0]?.earned ?? 0;
  const byStatus = Object.fromEntries(withdrawRows.map((r) => [r._id, r.total]));
  const withdrawn = byStatus.completed ?? 0;
  const pending = byStatus.pending ?? 0;

  return {
    earned,
    commissionPaid: earnRows[0]?.commission ?? 0, // what the company kept from this owner
    withdrawn,
    pending,
    available: earned - withdrawn - pending,
  };
}
