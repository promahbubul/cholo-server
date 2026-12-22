// Fills the database with demo owners, a demo customer and 14 vehicles,
// so the live site is not empty and reviewers can try every role.
// Run: pnpm seed:demo
// Safe to run again: accounts and vehicles are updated in place (matched by email and
// by owner + title), so their ids and any bookings made on them stay.
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { User } from "../models/user.model.js";
import { Vehicle } from "../models/vehicle.model.js";
import { DEMO_CUSTOMER, DEMO_OWNERS, DEMO_PASSWORD, DEMO_VEHICLES } from "./demoData.js";

async function upsertUser(name: string, email: string, role: "owner" | "customer") {
  const user = (await User.findOne({ email })) ?? new User({ email });
  user.set({ name, role, isBlocked: false, password: DEMO_PASSWORD, provider: "local" });
  await user.save(); // save() (not updateOne) so the pre("save") hook hashes the password
  return user;
}

await connectDB();

const owners = [];
for (const o of DEMO_OWNERS) owners.push(await upsertUser(o.name, o.email, "owner"));
await upsertUser(DEMO_CUSTOMER.name, DEMO_CUSTOMER.email, "customer");

let created = 0;
let updated = 0;
for (const { owner: ownerIndex, images, ...data } of DEMO_VEHICLES) {
  const owner = owners[ownerIndex]!;
  const result = await Vehicle.updateOne(
    { owner: owner._id, title: data.title },
    { $set: { ...data, images: [...images], isAvailable: true } },
    { upsert: true, runValidators: true } // upsert: create it if it does not exist yet
  );
  if (result.upsertedCount) created++;
  else updated++;
}

console.log(`✅ Demo data ready: ${owners.length} owners, 1 customer, ${created} vehicles created, ${updated} updated`);
console.log(`   Logins (password "${DEMO_PASSWORD}"): ${[...DEMO_OWNERS, DEMO_CUSTOMER].map((u) => u.email).join(", ")}`);
await mongoose.disconnect();
