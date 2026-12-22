import { Schema, model, type InferSchemaType } from "mongoose";

// A message sent from the Contact page. Only admins can read them.
const contactMessageSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true, index: true },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export type IContactMessage = InferSchemaType<typeof contactMessageSchema>;
export const ContactMessage = model("ContactMessage", contactMessageSchema);
