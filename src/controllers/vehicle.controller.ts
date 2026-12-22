import type { Request, Response } from "express";
import { Vehicle } from "../models/vehicle.model.js";
import { Booking, datesHeldFilter } from "../models/booking.model.js";
import { AppError } from "../utils/AppError.js";
import { toDate, todayInDhaka } from "../utils/dates.js";
import {
  listVehiclesQuerySchema,
  type CreateVehicleInput,
  type UpdateVehicleInput,
} from "../validations/vehicle.validation.js";

// Search text goes into a regular expression. Characters like ".", "*" or "("
// have special meaning there, so we escape them to search for them literally.
function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const SORT_MAP = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  price_asc: { pricePerDay: 1 },
  price_desc: { pricePerDay: -1 },
} as const;

// GET /api/vehicles (public)
// Search, filter, sort and pagination all happen in the database, not in the browser:
// the client only downloads the 9 vehicles it shows, not the whole collection.
export async function listVehicles(req: Request, res: Response) {
  const q = listVehiclesQuerySchema.parse(req.query); // bad query → ZodError → 400

  // 1. Filter: build the MongoDB query step by step
  const filter: Record<string, unknown> = { isAvailable: true };

  if (q.search) {
    const regex = new RegExp(escapeRegex(q.search), "i"); // "i" = ignore upper/lower case
    filter.$or = [{ title: regex }, { brand: regex }, { model: regex }];
  }
  if (q.type) filter.type = q.type;
  if (q.transmission) filter.transmission = q.transmission;
  if (q.location) filter.location = new RegExp(`^${escapeRegex(q.location)}$`, "i");
  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    filter.pricePerDay = {
      ...(q.minPrice !== undefined && { $gte: q.minPrice }),
      ...(q.maxPrice !== undefined && { $lte: q.maxPrice }),
    };
  }

  // 2. Pagination: page 1 skips 0, page 2 skips 9, page 3 skips 18 ...
  const skip = (q.page - 1) * q.limit;

  // 3. Two queries at the same time: this page's vehicles, and the total count
  //    (the total is needed to know how many pages there are)
  const [vehicles, total] = await Promise.all([
    Vehicle.find(filter)
      .sort({ ...SORT_MAP[q.sort], _id: 1 }) // _id as a tie-breaker keeps pages stable
      .skip(skip)
      .limit(q.limit)
      .populate("owner", "name photo"), // only the owner's name and photo, nothing private
    Vehicle.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: vehicles,
    meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  });
}

// GET /api/vehicles/:id (public)
export async function getVehicle(req: Request, res: Response) {
  const vehicle = await Vehicle.findById(req.params.id).populate("owner", "name photo");
  if (!vehicle) throw new AppError(404, "Vehicle not found");
  res.json({ success: true, data: vehicle });
}

// GET /api/vehicles/mine (owner): the owner's own vehicles, hidden ones included
export async function getMyVehicles(req: Request, res: Response) {
  const vehicles = await Vehicle.find({ owner: req.user!.id }).sort({ createdAt: -1 });
  res.json({ success: true, data: vehicles });
}

// POST /api/vehicles (owner)
export async function createVehicle(req: Request, res: Response) {
  const body = req.body as CreateVehicleInput;
  const vehicle = await Vehicle.create({ ...body, owner: req.user!.id });
  res.status(201).json({ success: true, message: "Vehicle added", data: vehicle });
}

// Ownership check, shared by update and delete.
// The role middleware already said "you are an owner". This answers a different question:
// "is this vehicle YOURS?". Without it, any owner could edit any other owner's car.
async function findVehicleForEdit(vehicleId: string, user: NonNullable<Request["user"]>) {
  const vehicle = await Vehicle.findById(vehicleId);
  if (!vehicle) throw new AppError(404, "Vehicle not found");

  const isOwner = vehicle.owner.toString() === user.id;
  const isAdmin = user.role === "admin";
  if (!isOwner && !isAdmin) throw new AppError(403, "You can only change your own vehicles");

  return vehicle;
}

// PATCH /api/vehicles/:id (owner of this vehicle, or admin)
export async function updateVehicle(req: Request, res: Response) {
  const vehicle = await findVehicleForEdit(req.params.id as string, req.user!);

  vehicle.set(req.body as UpdateVehicleInput); // only the fields that were sent
  await vehicle.save();

  res.json({ success: true, message: "Vehicle updated", data: vehicle });
}

// DELETE /api/vehicles/:id (owner of this vehicle, or admin)
export async function deleteVehicle(req: Request, res: Response) {
  const vehicle = await findVehicleForEdit(req.params.id as string, req.user!);
  // A customer may have paid for this vehicle: do not let it disappear under them
  const hasUpcomingBookings = await Booking.exists({
    vehicle: vehicle._id,
    endDate: { $gte: toDate(todayInDhaka()) },
    ...datesHeldFilter(),
  });
  if (hasUpcomingBookings) {
    throw new AppError(400, "This vehicle has upcoming bookings. Hide it instead of deleting it.");
  }

  await vehicle.deleteOne();
  res.json({ success: true, message: "Vehicle deleted" });
}
