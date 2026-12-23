import { Setting } from "../models/setting.model.js";

const KEY = "global";

// The one settings document. The first call creates it with the defaults
// (upsert + $setOnInsert), so a fresh database needs no setup step.
export async function getSettings() {
  const settings = await Setting.findOneAndUpdate(
    { key: KEY },
    { $setOnInsert: { key: KEY } }, // defaults from the schema fill in the rest
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );
  return settings!;
}

export async function getCommissionPercent() {
  return (await getSettings()).commissionPercent;
}
