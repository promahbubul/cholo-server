import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(50),
  email: z.email("Invalid email").trim().toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters").max(64),
  // A user can sign up as a customer or an owner. Never "admin": admins are created by us.
  role: z.enum(["customer", "owner"]).default("customer"),
});

export const loginSchema = z.object({
  email: z.email("Invalid email").trim().toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const googleLoginSchema = z.object({
  // The ID token that Google gives the browser after the user picks an account
  credential: z.string().min(1, "Google credential is required"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type GoogleLoginInput = z.infer<typeof googleLoginSchema>;
