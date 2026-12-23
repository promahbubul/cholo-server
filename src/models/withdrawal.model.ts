import { Schema, model, type InferSchemaType } from "mongoose";

export const WITHDRAW_METHODS = ["bkash", "nagad", "bank"] as const;
// pending → completed (admin sent the money) or rejected (money goes back to the balance)
export const WITHDRAW_STATUSES = ["pending", "completed", "rejected"] as const;

// An owner asking for their earnings. The admin sends the money by hand
// (bKash, Nagad or bank) and then marks the request completed.
const withdrawalSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
    // Always the owner's whole balance at the moment of the request (set by the server)
    amount: { type: Number, required: true, min: 1 },
    method: { type: String, enum: WITHDRAW_METHODS, required: true },
    accountName: { type: String, required: true, trim: true }, // name on the account
    accountNumber: { type: String, required: true, trim: true }, // mobile number or bank account
    bankName: { type: String, trim: true }, // only for method "bank"
    status: { type: String, enum: WITHDRAW_STATUSES, default: "pending" },
    adminNote: { type: String, default: "" }, // e.g. why it was rejected
    processedAt: { type: Date },
    processedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// At most ONE pending request per owner, enforced by MongoDB itself.
// A "partial" unique index only covers documents matching the filter, so an owner can
// have many completed/rejected requests but never two pending ones, even if they
// click "Withdraw" twice at the same moment.
withdrawalSchema.index({ owner: 1 }, { unique: true, partialFilterExpression: { status: "pending" } });
// For the owner's history (newest first). A different key on purpose: two indexes on the
// same key { owner: 1 } would clash, and Mongoose would silently keep only one of them.
withdrawalSchema.index({ owner: 1, createdAt: -1 });

export type IWithdrawal = InferSchemaType<typeof withdrawalSchema>;
export const Withdrawal = model("Withdrawal", withdrawalSchema);
