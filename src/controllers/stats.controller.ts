import type { Request, Response } from "express";
import { Types } from "mongoose";
import { Booking, BOOKING_STATUSES, type BookingStatus } from "../models/booking.model.js";
import { Payment } from "../models/payment.model.js";
import { Vehicle } from "../models/vehicle.model.js";
import { User, USER_ROLES, type UserRole } from "../models/user.model.js";
import { Withdrawal } from "../models/withdrawal.model.js";
import { getOwnerBalance } from "../services/wallet.js";
import { getCommissionPercent } from "../services/settings.js";
import { toDate, todayInDhaka, lastMonths } from "../utils/dates.js";

// Dashboard numbers. All counting and summing happens inside MongoDB with aggregate():
// the database sends back a few numbers instead of thousands of documents.

const CHART_MONTHS = 6;
// Paid but not finished yet: the owner will earn this once the booking is completed
const UPCOMING_STATUSES: BookingStatus[] = ["paid", "approved"];

type CountRow = { _id: string; count: number };
type SumRow = { _id: string | null; total: number };

// MongoDB returns only the groups that exist: [{ _id: "paid", count: 3 }].
// The dashboard wants every key, with 0 for the missing ones.
function toCounts<K extends string>(keys: readonly K[], rows: CountRow[]) {
  const result = Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
  for (const row of rows) result[row._id as K] = row.count;
  return result;
}

// Same idea for the chart: months with no money still need a bar of 0
function toMonthly(months: string[], rows: SumRow[]) {
  const totals = new Map(rows.map((r) => [r._id, r.total]));
  return months.map((month) => ({ month, total: totals.get(month) ?? 0 }));
}

// Pipeline stages: group documents by month (Bangladesh time) and add up a money field
function sumByMonth(dateField: string, amountField: string) {
  return {
    $group: {
      _id: { $dateToString: { format: "%Y-%m", date: `$${dateField}`, timezone: "Asia/Dhaka" } },
      total: { $sum: `$${amountField}` },
    },
  };
}
const countBy = (field: string) => ({ $group: { _id: `$${field}`, count: { $sum: 1 } } });

// Money that really went back to the customer: counted only once SSLCommerz says "refunded"
const refundedAmount = { $cond: [{ $eq: ["$refundStatus", "refunded"] }, "$refundAmount", 0] };
// The 2% fee Cholo keeps when a customer cancels. Counted from the moment the refund starts.
const keptCharge = { $cond: [{ $in: ["$refundStatus", ["processing", "refunded"]] }, "$refundCharge", 0] };

// Add two monthly charts together (or take one away from the other with sign = -1)
function mergeMonthly(a: SumRow[], b: SumRow[], sign: 1 | -1) {
  const totals = new Map(a.map((r) => [r._id, r.total]));
  for (const r of b) totals.set(r._id, (totals.get(r._id) ?? 0) + sign * r.total);
  return [...totals].map(([_id, total]) => ({ _id, total }));
}

// The first moment of the oldest month on the chart, e.g. 1 July 2026 00:00 in Dhaka
function chartStart(months: string[]) {
  return new Date(`${months[0]}-01T00:00:00+06:00`);
}

// GET /api/stats/customer
export async function customerStats(req: Request, res: Response) {
  // aggregate() does not convert strings to ObjectIds the way find() does, so we do it here
  const customer = new Types.ObjectId(req.user!.id);

  const [statusRows, spentRows, upcomingBookings] = await Promise.all([
    Booking.aggregate<CountRow>([{ $match: { customer } }, countBy("status")]),
    Payment.aggregate<SumRow>([
      { $match: { customer, status: "success" } },
      { $group: { _id: null, total: { $sum: { $subtract: ["$amount", refundedAmount] } } } },
    ]),
    Booking.countDocuments({
      customer,
      status: { $in: ["paid", "approved"] },
      endDate: { $gte: toDate(todayInDhaka()) },
    }),
  ]);

  const bookingsByStatus = toCounts(BOOKING_STATUSES, statusRows);
  res.json({
    success: true,
    data: {
      totalBookings: Object.values(bookingsByStatus).reduce((a, b) => a + b, 0),
      upcomingBookings,
      totalSpent: spentRows[0]?.total ?? 0,
      bookingsByStatus,
    },
  });
}

// GET /api/stats/owner
export async function ownerStats(req: Request, res: Response) {
  const owner = new Types.ObjectId(req.user!.id);
  const months = lastMonths(CHART_MONTHS);

  const [totalVehicles, availableVehicles, statusRows, upcomingRows, monthlyRows, balance] = await Promise.all([
    Vehicle.countDocuments({ owner }),
    Vehicle.countDocuments({ owner, isAvailable: true }),
    Booking.aggregate<CountRow>([{ $match: { owner } }, countBy("status")]),
    Booking.aggregate<SumRow>([
      { $match: { owner, status: { $in: UPCOMING_STATUSES } } },
      { $group: { _id: null, total: { $sum: "$ownerEarning" } } },
    ]),
    // Earnings after commission, in the month the booking was completed
    Booking.aggregate<SumRow>([
      { $match: { owner, status: "completed", completedAt: { $gte: chartStart(months) } } },
      sumByMonth("completedAt", "ownerEarning"),
    ]),
    getOwnerBalance(req.user!.id),
  ]);

  const bookingsByStatus = toCounts(BOOKING_STATUSES, statusRows);
  res.json({
    success: true,
    data: {
      totalVehicles,
      availableVehicles,
      totalBookings: Object.values(bookingsByStatus).reduce((a, b) => a + b, 0),
      pendingApprovals: bookingsByStatus.paid, // paid bookings wait for the owner to approve
      totalEarnings: balance.earned, // after commission, completed bookings only
      availableBalance: balance.available, // what they can withdraw right now
      upcomingEarnings: upcomingRows[0]?.total ?? 0, // paid or approved, not completed yet
      bookingsByStatus,
      monthlyEarnings: toMonthly(months, monthlyRows),
    },
  });
}

// GET /api/stats/admin
export async function adminStats(_req: Request, res: Response) {
  const months = lastMonths(CHART_MONTHS);

  const [
    roleRows,
    blockedUsers,
    typeRows,
    statusRows,
    revenueRows,
    paidMonthly,
    refundedMonthly,
    refundRows,
    splitRows,
    withdrawRows,
    commissionPercent,
  ] = await Promise.all([
      User.aggregate<CountRow>([countBy("role")]),
      User.countDocuments({ isBlocked: true }),
      Vehicle.aggregate<CountRow>([countBy("type")]),
      Booking.aggregate<CountRow>([countBy("status")]),
      Payment.aggregate<SumRow & { count: number; refunded: number; charges: number }>([
        { $match: { status: "success" } },
        {
          $group: {
            _id: null,
            total: { $sum: "$amount" },
            count: { $sum: 1 },
            refunded: { $sum: refundedAmount },
            charges: { $sum: keptCharge },
          },
        },
      ]),
      // Chart: money in, by the month it was paid...
      Payment.aggregate<SumRow>([
        { $match: { status: "success", paidAt: { $gte: chartStart(months) } } },
        sumByMonth("paidAt", "amount"),
      ]),
      // ...minus money sent back, in the month the refund finished
      Payment.aggregate<SumRow>([
        { $match: { status: "success", refundStatus: "refunded", refundedAt: { $gte: chartStart(months) } } },
        sumByMonth("refundedAt", "refundAmount"),
      ]),
      Payment.aggregate<CountRow>([{ $match: { refundStatus: { $in: ["processing", "failed"] } } }, countBy("refundStatus")]),
      // Completed bookings: what the company kept, and what the owners earned
      Booking.aggregate<{ commission: number; ownerEarning: number }>([
        { $match: { status: "completed" } },
        { $group: { _id: null, commission: { $sum: "$commissionAmount" }, ownerEarning: { $sum: "$ownerEarning" } } },
      ]),
      Withdrawal.aggregate<{ _id: string; total: number; count: number }>([
        { $match: { status: { $in: ["pending", "completed"] } } },
        { $group: { _id: "$status", total: { $sum: "$amount" }, count: { $sum: 1 } } },
      ]),
      getCommissionPercent(),
    ]);

  const usersByRole = toCounts<UserRole>(USER_ROLES, roleRows);
  const vehiclesByType = toCounts(["car", "bike"] as const, typeRows);
  const bookingsByStatus = toCounts(BOOKING_STATUSES, statusRows);
  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
  const withdrawals = Object.fromEntries(withdrawRows.map((r) => [r._id, r]));
  const ownersEarned = splitRows[0]?.ownerEarning ?? 0;

  res.json({
    success: true,
    data: {
      totalUsers: sum(usersByRole),
      blockedUsers,
      usersByRole,
      totalVehicles: sum(vehiclesByType),
      vehiclesByType,
      totalBookings: sum(bookingsByStatus),
      bookingsByStatus,
      // Everything customers paid, minus what was refunded. A 2% fee stays in here.
      totalRevenue: (revenueRows[0]?.total ?? 0) - (revenueRows[0]?.refunded ?? 0),
      successfulPayments: revenueRows[0]?.count ?? 0,
      totalRefunded: revenueRows[0]?.refunded ?? 0,
      refundCharges: revenueRows[0]?.charges ?? 0, // fees kept from customer cancellations
      refunds: toCounts(["processing", "failed"] as const, refundRows),
      monthlyRevenue: toMonthly(months, mergeMonthly(paidMonthly, refundedMonthly, -1)),
      commissionPercent,
      totalCommission: splitRows[0]?.commission ?? 0, // the company's own income
      // Money the company holds for owners: earned minus what was already sent.
      // It goes down when the admin completes a withdrawal.
      ownersPayable: ownersEarned - (withdrawals.completed?.total ?? 0),
      pendingWithdrawals: {
        count: withdrawals.pending?.count ?? 0,
        amount: withdrawals.pending?.total ?? 0,
      },
    },
  });
}
