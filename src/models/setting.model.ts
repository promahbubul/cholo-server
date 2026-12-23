import { Schema, model, type InferSchemaType } from "mongoose";

// Site-wide settings the admin can change from the dashboard.
// There is only ever ONE document, found by key "global" (see services/settings.ts).
export const DEFAULT_COMMISSION_PERCENT = 10;
export const MAX_COMMISSION_PERCENT = 50;

const settingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    // The share of every booking the company keeps. The owner gets the rest.
    commissionPercent: {
      type: Number,
      required: true,
      min: 0,
      max: MAX_COMMISSION_PERCENT,
      default: DEFAULT_COMMISSION_PERCENT,
    },
  },
  { timestamps: true }
);

export type ISetting = InferSchemaType<typeof settingSchema>;
export const Setting = model("Setting", settingSchema);
