import multer from "multer";
import { AppError } from "../utils/AppError.js";

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

// Reads one uploaded file from a multipart/form-data request into memory (req.file.buffer).
// Memory, not disk: we only pass it on to Cloudinary, and 2 MB fits easily.
export const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 }, // bigger files are cut off with an error
  fileFilter: (_req, file, accept) => {
    if (!ALLOWED_TYPES.includes(file.mimetype)) {
      return accept(new AppError(400, "Only JPG, PNG or WebP images are allowed"));
    }
    accept(null, true);
  },
}).single("image"); // the form field must be called "image"
