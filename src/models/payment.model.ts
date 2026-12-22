import { Schema, model, type InferSchemaType } from "mongoose";

// initiated → success | failed | cancelled
export const PAYMENT_STATUSES = ["initiated", "success", "failed", "cancelled"] as const;

// One document per payment attempt. A booking can have several attempts
// (e.g. the first card was declined), but at most one "success".
const paymentSchema = new Schema(
  {
    booking: { type: Schema.Types.ObjectId, ref: "Booking", required: true, index: true },
    customer: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: "BDT" },
    // Our own id for this attempt. We send it to SSLCommerz and it sends it back,
    // so we know which payment a callback is about.
    tranId: { type: String, required: true, unique: true },
    status: { type: String, enum: PAYMENT_STATUSES, default: "initiated" },
    // Filled in from SSLCommerz's validation response
    valId: { type: String },
    bankTranId: { type: String },
    cardType: { type: String },
    paidAt: { type: Date },
    note: { type: String, default: "" }, // e.g. why it failed, or "refund needed"
  },
  { timestamps: true }
);

export type IPayment = InferSchemaType<typeof paymentSchema>;
export const Payment = model("Payment", paymentSchema);
