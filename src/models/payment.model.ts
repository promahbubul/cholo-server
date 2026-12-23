import { Schema, model, type InferSchemaType } from "mongoose";

// initiated → success | failed | cancelled
export const PAYMENT_STATUSES = ["initiated", "success", "failed", "cancelled"] as const;

// Only for a "success" payment whose booking was cancelled:
// none → processing (sent to SSLCommerz) → refunded, or failed (the admin can retry)
export const REFUND_STATUSES = ["none", "processing", "refunded", "failed"] as const;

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
    note: { type: String, default: "" }, // e.g. why it failed, or why it was refunded

    // ---- Refund (see services/refund.ts) ----
    refundStatus: { type: String, enum: REFUND_STATUSES, default: "none", index: true },
    refundAmount: { type: Number, default: 0 }, // what goes back to the customer
    refundCharge: { type: Number, default: 0 }, // what Cholo keeps (2% when the customer cancels)
    refundRefId: { type: String }, // SSLCommerz's id for the refund, used to ask for its status
    refundError: { type: String, default: "" }, // why starting the refund failed
    refundInitiatedAt: { type: Date },
    refundCheckedAt: { type: Date }, // last time we asked SSLCommerz (to not ask too often)
    refundedAt: { type: Date },
  },
  { timestamps: true }
);

export type IPayment = InferSchemaType<typeof paymentSchema>;
export const Payment = model("Payment", paymentSchema);
