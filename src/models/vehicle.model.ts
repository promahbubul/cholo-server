import { Schema, model, type InferSchemaType } from "mongoose";

export const VEHICLE_TYPES = ["car", "bike"] as const;
export const TRANSMISSIONS = ["manual", "automatic"] as const;
export const FUEL_TYPES = ["petrol", "diesel", "octane", "cng", "electric", "hybrid"] as const;

const vehicleSchema = new Schema(
  {
    // Who listed this vehicle. ref: "User" lets us .populate("owner") to get the owner's details.
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true }, // e.g. "Toyota Axio 2018"
    type: { type: String, enum: VEHICLE_TYPES, required: true },
    brand: { type: String, required: true, trim: true },
    model: { type: String, required: true, trim: true },
    year: { type: Number, required: true },
    pricePerDay: { type: Number, required: true }, // in BDT
    location: { type: String, required: true, trim: true }, // city, e.g. "Dhaka"
    seats: { type: Number, required: true },
    transmission: { type: String, enum: TRANSMISSIONS, required: true },
    fuelType: { type: String, enum: FUEL_TYPES, required: true },
    images: { type: [String], default: [] }, // image URLs
    description: { type: String, default: "", trim: true },
    // The owner can hide a vehicle from the listing without deleting it
    isAvailable: { type: Boolean, default: true },
    // Not real data: every booking writes to this field inside its transaction.
    // Two bookings for the same vehicle at the same moment then write to the same
    // document, MongoDB lets only one go first, and the other retries and sees the clash.
    bookingLock: { type: Number, default: 0, select: false },
  },
  { timestamps: true }
);

// Speeds up the most common listing query: available vehicles of a type, sorted by price
vehicleSchema.index({ isAvailable: 1, type: 1, pricePerDay: 1 });

export type IVehicle = InferSchemaType<typeof vehicleSchema>;
export const Vehicle = model("Vehicle", vehicleSchema);
