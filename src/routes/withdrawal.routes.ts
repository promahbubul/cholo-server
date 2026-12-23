import { Router } from "express";
import { validate } from "../middlewares/validate.js";
import { verifyToken, verifyOwner, verifyAdmin } from "../middlewares/auth.js";
import { createWithdrawalSchema, processWithdrawalSchema } from "../validations/withdrawal.validation.js";
import {
  getMyBalance,
  createWithdrawal,
  getMyWithdrawals,
  getAllWithdrawals,
  processWithdrawal,
} from "../controllers/withdrawal.controller.js";

const router = Router();

router.use(verifyToken); // every route here needs a login

// Owner: fixed paths first, so "balance" and "my" are not read as an :id
router.get("/balance", verifyOwner, getMyBalance);
router.get("/my", verifyOwner, getMyWithdrawals);
router.post("/", verifyOwner, validate(createWithdrawalSchema), createWithdrawal);

// Admin
router.get("/", verifyAdmin, getAllWithdrawals);
router.patch("/:id", verifyAdmin, validate(processWithdrawalSchema), processWithdrawal);

export default router;
