import { Router } from "express";
import { validate } from "../middlewares/validate.js";
import { verifyToken, verifyAdmin } from "../middlewares/auth.js";
import { updateRoleSchema, updateBlockSchema, updateProfileSchema } from "../validations/user.validation.js";
import { listUsers, updateUserRole, updateUserBlock, updateMyProfile } from "../controllers/user.controller.js";

const router = Router();

// Every route here needs a login
router.use(verifyToken);

router.patch("/me", validate(updateProfileSchema), updateMyProfile);

// Admin only
router.get("/", verifyAdmin, listUsers);
router.patch("/:id/role", verifyAdmin, validate(updateRoleSchema), updateUserRole);
router.patch("/:id/block", verifyAdmin, validate(updateBlockSchema), updateUserBlock);

export default router;
