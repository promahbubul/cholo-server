// Fills the database with demo owners, a demo customer, a demo admin and 14 vehicles,
// so the live site is not empty and reviewers can try every role.
// Run: pnpm seed:demo
// Safe to run again: accounts and vehicles are updated in place (matched by email and
// by owner + title), so their ids and any bookings made on them stay.
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { User, type UserRole } from "../models/user.model.js";
import { Vehicle } from "../models/vehicle.model.js";
import { DEMO_ADMIN, DEMO_CUSTOMER, DEMO_OWNERS, DEMO_PASSWORD, DEMO_VEHICLES } from "./demoData.js";

async function upsertUser(name: string, email: string, role: UserRole) {
  const user = (await User.findOne({ email })) ?? new User({ email });
  user.set({ name, role, isBlocked: false, password: DEMO_PASSWORD, provider: "local" });
  await user.save(); // save() (not updateOne) so the pre("save") hook hashes the password
  return user;
}

await connectDB();

const owners = [];
for (const o of DEMO_OWNERS) owners.push(await upsertUser(o.name, o.email, "owner"));
await upsertUser(DEMO_CUSTOMER.name, DEMO_CUSTOMER.email, "customer");
await upsertUser(DEMO_ADMIN.name, DEMO_ADMIN.email, "admin");

const DAY_MS = 24 * 60 * 60 * 1000;
const now = Date.now();

let created = 0;
let updated = 0;
for (const [index, { owner: ownerIndex, images, ...data }] of DEMO_VEHICLES.entries()) {
  const owner = owners[ownerIndex]!;
  // Spread the listing dates: the first vehicle was "listed" today, the next one a day
  // earlier, and so on. "Newest first" then follows the order in demoData.ts, and the
  // vehicles do not all look listed in the same second.
  const listedAt = new Date(now - index * DAY_MS);
  const result = await Vehicle.updateOne(
    { owner: owner._id, title: data.title },
    { $set: { ...data, images: [...images], isAvailable: true, createdAt: listedAt, updatedAt: listedAt } },
    // upsert: create it if it does not exist yet.
    // timestamps: false: we set createdAt and updatedAt ourselves here, so Mongoose
    // must not add its own (it would put updatedAt back to "now").
    // overwriteImmutable: createdAt is immutable once a document exists, and Mongoose
    // silently drops it from updates. This seed is the one place allowed to change it.
    { upsert: true, runValidators: true, timestamps: false, overwriteImmutable: true }
  );
  if (result.upsertedCount) created++;
  else updated++;
}

console.log(`✅ Demo data ready: ${owners.length} owners, 1 customer, 1 admin, ${created} vehicles created, ${updated} updated`);
console.log(`   Logins (password "${DEMO_PASSWORD}"): ${[...DEMO_OWNERS, DEMO_CUSTOMER, DEMO_ADMIN].map((u) => u.email).join(", ")}`);
await mongoose.disconnect();
