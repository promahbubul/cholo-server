import { Router } from "express";
import { validate } from "../middlewares/validate.js";
import { verifyToken, verifyRole, verifyAdmin } from "../middlewares/auth.js";
import { initPaymentSchema } from "../validations/payment.validation.js";
import {
  initPayment,
  paymentSuccess,
  paymentFail,
  paymentCancel,
  paymentIpn,
  getMyPayments,
  getAllPayments,
  checkRefundNow,
  retryRefund,
} from "../controllers/payment.controller.js";

const router = Router();

router.post("/init", verifyToken, verifyRole("customer"), validate(initPaymentSchema), initPayment);

// Called by SSLCommerz, not by our client: no verifyToken here (see the controller for why)
router.post("/success", paymentSuccess);
router.post("/fail", paymentFail);
router.post("/cancel", paymentCancel);
router.post("/ipn", paymentIpn);

router.get("/my", verifyToken, verifyRole("customer"), getMyPayments);
router.get("/", verifyToken, verifyAdmin, getAllPayments);
router.post("/:id/refund/check", verifyToken, verifyAdmin, checkRefundNow);
router.post("/:id/refund/retry", verifyToken, verifyAdmin, retryRefund);

export default router;
