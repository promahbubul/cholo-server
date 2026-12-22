import { z } from "zod";
import { VEHICLE_TYPES, TRANSMISSIONS, FUEL_TYPES } from "../models/vehicle.model.js";

const currentYear = new Date().getFullYear();

// Body for POST /api/vehicles.
// Note: there is no "owner" field. The owner always comes from the token (req.user),
// so nobody can create a vehicle in someone else's name. Unknown keys are stripped.
export const createVehicleSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(100),
  type: z.enum(VEHICLE_TYPES),
  brand: z.string().trim().min(2).max(50),
  model: z.string().trim().min(1).max(50),
  year: z.number().int().min(1990).max(currentYear + 1),
  pricePerDay: z.number().int().positive("Price must be more than 0").max(1_000_000),
  location: z.string().trim().min(2).max(50),
  seats: z.number().int().min(1).max(20),
  transmission: z.enum(TRANSMISSIONS),
  fuelType: z.enum(FUEL_TYPES),
  images: z.array(z.url("Each image must be a valid URL")).min(1, "Add at least one image").max(5),
  description: z.string().trim().max(1000).optional(),
  isAvailable: z.boolean().optional(),
});

// PATCH: same rules, but every field is optional (send only what changed)
export const updateVehicleSchema = createVehicleSchema.partial();

// Query string for GET /api/vehicles, e.g. ?search=axio&type=car&sort=price_asc&page=2
// Everything in a URL is a string, so z.coerce turns "2" into the number 2.
export const SORT_OPTIONS = ["newest", "oldest", "price_asc", "price_desc"] as const;

export const listVehiclesQuerySchema = z.object({
  search: z.string().trim().max(50).optional(),
  type: z.enum(VEHICLE_TYPES).optional(),
  location: z.string().trim().max(50).optional(),
  transmission: z.enum(TRANSMISSIONS).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sort: z.enum(SORT_OPTIONS).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(9), // max 50: nobody can ask for 1 million rows
});

export type CreateVehicleInput = z.infer<typeof createVehicleSchema>;
export type UpdateVehicleInput = z.infer<typeof updateVehicleSchema>;
