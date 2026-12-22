import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import { User } from "../models/user.model.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { signToken, setAuthCookie, clearAuthCookie } from "../utils/jwt.js";
import type { RegisterInput, LoginInput, GoogleLoginInput } from "../validations/auth.validation.js";

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

// Only the safe fields we send to the client. The password hash never leaves the server.
type UserDoc = InstanceType<typeof User>;
function toPublicUser(user: UserDoc) {
  return { id: user.id, name: user.name, email: user.email, photo: user.photo, role: user.role };
}

// Create the JWT, put it in the cookie, and send the user back
function sendLoginResponse(res: Response, user: UserDoc, statusCode: number, message: string) {
  setAuthCookie(res, signToken(user.id));
  res.status(statusCode).json({ success: true, message, data: toPublicUser(user) });
}

// POST /api/auth/register
export async function register(req: Request, res: Response) {
  const { name, email, password, role } = req.body as RegisterInput;

  const exists = await User.exists({ email });
  if (exists) throw new AppError(409, "An account with this email already exists");

  // The password is hashed by the pre("save") hook in the User model
  const user = await User.create({ name, email, password, role, provider: "local" });
  sendLoginResponse(res, user, 201, "Account created");
}

// POST /api/auth/login
export async function login(req: Request, res: Response) {
  const { email, password } = req.body as LoginInput;

  // password has select: false, so we must ask for it explicitly here
  const user = await User.findOne({ email }).select("+password");

  // Same message for "no user" and "wrong password": we do not tell an attacker
  // which emails are registered.
  if (!user) throw new AppError(401, "Invalid email or password");
  if (!user.password) throw new AppError(400, "This account uses Google login");

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) throw new AppError(401, "Invalid email or password");
  if (user.isBlocked) throw new AppError(403, "Your account has been blocked");

  sendLoginResponse(res, user, 200, "Logged in");
}

// POST /api/auth/google
// The browser signs in with Google and sends us the ID token (credential).
// We never trust it blindly: we ask google-auth-library to verify its signature.
export async function googleLogin(req: Request, res: Response) {
  if (!env.GOOGLE_CLIENT_ID) throw new AppError(500, "Google login is not configured");
  const { credential } = req.body as GoogleLoginInput;

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: env.GOOGLE_CLIENT_ID, // the token must be made for OUR app
    });
    payload = ticket.getPayload();
  } catch {
    throw new AppError(401, "Invalid Google credential");
  }

  if (!payload?.email || !payload.email_verified) {
    throw new AppError(401, "Google account email is not verified");
  }

  // First Google login → create the account. Later logins → find it.
  let user = await User.findOne({ email: payload.email });
  if (!user) {
    user = await User.create({
      name: payload.name ?? payload.email,
      email: payload.email,
      photo: payload.picture ?? "",
      provider: "google",
    });
  }
  if (user.isBlocked) throw new AppError(403, "Your account has been blocked");

  sendLoginResponse(res, user, 200, "Logged in with Google");
}

// POST /api/auth/logout
export function logout(_req: Request, res: Response) {
  clearAuthCookie(res);
  res.json({ success: true, message: "Logged out" });
}

// GET /api/auth/me → the logged-in user (the client calls this on page load)
export async function getMe(req: Request, res: Response) {
  const user = await User.findById(req.user!.id); // verifyToken already set req.user
  if (!user) throw new AppError(404, "User not found");
  res.json({ success: true, data: toPublicUser(user) });
}
