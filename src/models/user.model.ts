import { Schema, model, type InferSchemaType } from "mongoose";
import bcrypt from "bcryptjs";

export const USER_ROLES = ["customer", "owner", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true, // MongoDB creates a unique index: no two users with the same email
      lowercase: true, // "Ali@Mail.com" and "ali@mail.com" are the same user
      trim: true,
    },
    // Google users have no password, so it is not required.
    // select: false → never returned by queries unless we ask with .select("+password")
    password: { type: String, select: false },
    photo: { type: String, default: "" },
    role: { type: String, enum: USER_ROLES, default: "customer" },
    isBlocked: { type: Boolean, default: false },
    // How the account was created: email/password or Google
    provider: { type: String, enum: ["local", "google"], default: "local" },
  },
  { timestamps: true } // adds createdAt and updatedAt automatically
);

// Runs before every save(). Hash the password only when it is new or changed,
// otherwise we would hash an already-hashed password again.
userSchema.pre("save", async function () {
  if (!this.isModified("password") || !this.password) return;
  this.password = await bcrypt.hash(this.password, 10); // 10 = salt rounds (cost)
});

export type IUser = InferSchemaType<typeof userSchema>;
export const User = model("User", userSchema);
