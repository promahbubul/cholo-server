import { Router } from "express";
import { validate } from "../middlewares/validate.js";
import { verifyToken } from "../middlewares/auth.js";
import { registerSchema, loginSchema, googleLoginSchema } from "../validations/auth.validation.js";
import { register, login, googleLogin, logout, getMe } from "../controllers/auth.controller.js";

const router = Router();

// Middlewares run left to right: validate the body first, then the controller
router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);
router.post("/google", validate(googleLoginSchema), googleLogin);
router.post("/logout", logout);
router.get("/me", verifyToken, getMe); // private: needs a valid token

export default router;
