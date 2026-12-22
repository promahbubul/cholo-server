// Creates the first admin, because nobody can sign up as admin through the API.
// Run: pnpm seed:admin   (reads ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD from .env)
// Safe to run again: an existing account with that email becomes admin, gets unblocked,
// and its password is set to ADMIN_PASSWORD.
import "dotenv/config";
import mongoose from "mongoose";
import { z } from "zod";
import { connectDB } from "../config/db.js";
import { User } from "../models/user.model.js";

const parsed = z
  .object({
    ADMIN_NAME: z.string().trim().min(2).default("Admin"),
    ADMIN_EMAIL: z.email().trim().toLowerCase(),
    ADMIN_PASSWORD: z.string().min(8, "ADMIN_PASSWORD must be at least 8 characters"),
  })
  .safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Set these in .env first:", z.flattenError(parsed.error).fieldErrors);
  process.exit(1);
}
const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = parsed.data;

await connectDB();

const existing = await User.findOne({ email: ADMIN_EMAIL });
if (existing) {
  existing.role = "admin";
  existing.isBlocked = false;
  existing.password = ADMIN_PASSWORD; // hashed by the pre("save") hook
  await existing.save();
  console.log(`✅ ${ADMIN_EMAIL} is now an admin (password updated)`);
} else {
  await User.create({ name: ADMIN_NAME, email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: "admin" });
  console.log(`✅ Admin created: ${ADMIN_EMAIL}`);
}

await mongoose.disconnect();
