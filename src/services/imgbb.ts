import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

type ImgbbResponse = {
  success?: boolean;
  data?: { url: string };
  error?: { message?: string };
};

// Sends an image to ImgBB and returns its public URL.
// Our secret API key is added here on the server, so the browser never sees it.
export async function uploadToImgbb(file: Buffer, filename: string) {
  if (!env.IMGBB_API_KEY) throw new AppError(500, "Image upload is not configured");

  const form = new FormData();
  form.append("image", file.toString("base64")); // ImgBB accepts the file as base64 text
  form.append("name", filename.replace(/\.[^.]+$/, "")); // without the extension

  const res = await fetch(`https://api.imgbb.com/1/upload?key=${env.IMGBB_API_KEY}`, {
    method: "POST",
    body: form,
  });
  const json = (await res.json().catch(() => ({}))) as ImgbbResponse;

  if (!res.ok || !json.success || !json.data?.url) {
    throw new AppError(502, `Image upload failed: ${json.error?.message ?? "ImgBB did not answer"}`);
  }
  return json.data.url;
}
