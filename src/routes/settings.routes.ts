import { Router, type Request, type Response } from "express";
import { validate } from "../middlewares/validate.js";
import { verifyToken, verifyAdmin } from "../middlewares/auth.js";
import { updateSettingsSchema, type UpdateSettingsInput } from "../validations/withdrawal.validation.js";
import { getSettings } from "../services/settings.js";

const router = Router();

router.use(verifyToken, verifyAdmin); // only admins read or change settings

// GET /api/settings
router.get("/", async (_req: Request, res: Response) => {
  const { commissionPercent } = await getSettings();
  res.json({ success: true, data: { commissionPercent } });
});

// PATCH /api/settings: a new rate applies to bookings made from now on.
// Existing bookings keep the rate saved on them.
router.patch("/", validate(updateSettingsSchema), async (req: Request, res: Response) => {
  const { commissionPercent } = req.body as UpdateSettingsInput;
  const settings = await getSettings();
  settings.commissionPercent = commissionPercent;
  await settings.save();
  res.json({ success: true, message: `Commission set to ${commissionPercent}%`, data: { commissionPercent } });
});

export default router;
