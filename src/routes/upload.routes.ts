import { Router, type Request, type Response } from "express";
import { verifyToken, verifyRole } from "../middlewares/auth.js";
import { uploadImage } from "../middlewares/upload.js";
import { uploadToCloudinary } from "../services/cloudinary.js";
import { AppError } from "../utils/AppError.js";

const router = Router();

// POST /api/uploads/image (owner or admin), form field "image"
// Order matters: check the login and role BEFORE reading the file,
// so strangers cannot even make us receive their uploads.
router.post("/image", verifyToken, verifyRole("owner", "admin"), uploadImage, async (req: Request, res: Response) => {
  if (!req.file) throw new AppError(400, "Choose an image to upload");

  const url = await uploadToCloudinary(req.file.buffer, req.file.mimetype);
  res.status(201).json({ success: true, message: "Image uploaded", data: { url } });
});

export default router;
