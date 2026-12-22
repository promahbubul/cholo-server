import { Router } from "express";
import { validate } from "../middlewares/validate.js";
import { verifyToken, verifyAdmin } from "../middlewares/auth.js";
import { createContactSchema, updateContactSchema } from "../validations/contact.validation.js";
import {
  createContactMessage,
  listContactMessages,
  updateContactMessage,
  deleteContactMessage,
} from "../controllers/contact.controller.js";

const router = Router();

// Anyone can send a message, no login needed
router.post("/", validate(createContactSchema), createContactMessage);

// Only admins read and manage them
router.get("/", verifyToken, verifyAdmin, listContactMessages);
router.patch("/:id", verifyToken, verifyAdmin, validate(updateContactSchema), updateContactMessage);
router.delete("/:id", verifyToken, verifyAdmin, deleteContactMessage);

export default router;
