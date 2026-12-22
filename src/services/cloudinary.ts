import crypto from "node:crypto";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

// Cloudinary folders: vehicle photos and profile photos are kept apart
export const UPLOAD_FOLDERS = { vehicles: "cholo/vehicles", avatars: "cholo/avatars" } as const;
type UploadFolder = keyof typeof UPLOAD_FOLDERS;

type CloudinaryResponse = {
  secure_url?: string;
  error?: { message?: string };
};

// A "signed upload": we prove to Cloudinary that this request comes from us,
// without ever sending the API secret.
//   1. Put the upload options in alphabetical order: "folder=cholo/vehicles&timestamp=1767000000"
//   2. Add the API secret to the end and hash it with SHA-1 → the signature
//   3. Send the options + API key + signature. Cloudinary repeats steps 1-2 with its own copy
//      of the secret; if the signatures match, the upload is accepted.
// Because the timestamp is part of the signature, an old signature stops working after a while.
function sign(params: Record<string, string>, secret: string) {
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return crypto.createHash("sha1").update(toSign + secret).digest("hex");
}

// Sends an image to Cloudinary and returns its public https URL
export async function uploadToCloudinary(file: Buffer, mimetype: string, folder: UploadFolder) {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: secret } = env;
  if (!cloud || !apiKey || !secret) throw new AppError(500, "Image upload is not configured");

  const params = { folder: UPLOAD_FOLDERS[folder], timestamp: String(Math.floor(Date.now() / 1000)) };

  const form = new FormData();
  // The file as a data URI: "data:image/png;base64,iVBORw0..."
  form.append("file", `data:${mimetype};base64,${file.toString("base64")}`);
  form.append("api_key", apiKey);
  form.append("folder", params.folder);
  form.append("timestamp", params.timestamp);
  form.append("signature", sign(params, secret));

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
    method: "POST",
    body: form,
  });
  const json = (await res.json().catch(() => ({}))) as CloudinaryResponse;

  if (!res.ok || !json.secure_url) {
    throw new AppError(502, `Image upload failed: ${json.error?.message ?? "Cloudinary did not answer"}`);
  }
  return json.secure_url;
}
