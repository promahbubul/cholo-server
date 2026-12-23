import "dotenv/config";
import { z } from "zod";

// Validate environment variables once at startup.
// If something is missing, the server crashes immediately with a clear message
// instead of failing later in a random place.
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production"]).default("development"),
  PORT: z.coerce.number().default(5000),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  CLIENT_URL: z.string().url(),
  // Used to sign JWTs. Long and random, so nobody can guess it and forge tokens.
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  // From Google Cloud Console. Optional so the server still starts without it;
  // only Google login will refuse to work until it is set.
  GOOGLE_CLIENT_ID: z.string().optional(),
  // This server's own public URL. SSLCommerz sends the customer back to it after paying.
  // Required in production (checked below); in development it falls back to localhost.
  SERVER_URL: z.union([z.string().url(), z.literal("")]).optional(), // "" (an empty line in .env) = not set
  // SSLCommerz store credentials. Optional for the same reason as GOOGLE_CLIENT_ID.
  SSLC_STORE_ID: z.string().optional(),
  SSLC_STORE_PASSWORD: z.string().optional(),
  // "true" only with a real (live) store. Default: sandbox, where no real money moves.
  SSLC_IS_LIVE: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
  // Cloudinary account for vehicle photo uploads. The secret stays on the server:
  // the browser sends photos to us, and we upload them to Cloudinary.
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
})
  // A rule about two fields together, so it goes on the whole object.
  // In production a localhost callback URL would silently break every payment:
  // SSLCommerz would send the customer to "localhost" on THEIR own computer.
  .superRefine((e, ctx) => {
    if (e.NODE_ENV === "production" && !e.SERVER_URL) {
      ctx.addIssue({ code: "custom", path: ["SERVER_URL"], message: "SERVER_URL is required in production" });
    }
  })
  .transform((e) => ({ ...e, SERVER_URL: e.SERVER_URL || `http://localhost:${e.PORT}` }));

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables:");
  console.error(z.flattenError(parsed.error).fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";
