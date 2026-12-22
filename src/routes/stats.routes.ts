import { Router } from "express";
import { verifyToken, verifyRole, verifyOwner, verifyAdmin } from "../middlewares/auth.js";
import { customerStats, ownerStats, adminStats } from "../controllers/stats.controller.js";

const router = Router();

// One dashboard per role, each with its own numbers
router.get("/customer", verifyToken, verifyRole("customer"), customerStats);
router.get("/owner", verifyToken, verifyOwner, ownerStats);
router.get("/admin", verifyToken, verifyAdmin, adminStats);

export default router;
