import jwt from "jsonwebtoken";
import type { Response } from "express";
import { env, isProduction } from "../config/env.js";

const TOKEN_COOKIE = "token";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export type TokenPayload = { id: string };

export function signToken(userId: string) {
  // Only the user id goes inside. A JWT is signed, not encrypted:
  // anyone can decode and read it, so never put secrets in it.
  return jwt.sign({ id: userId } satisfies TokenPayload, env.JWT_SECRET, {
    expiresIn: "7d",
  });
}

export function verifyJwt(token: string) {
  // Throws if the signature is wrong or the token has expired
  return jwt.verify(token, env.JWT_SECRET) as TokenPayload;
}

// Cookie options must be the same when setting and clearing the cookie
const cookieOptions = {
  httpOnly: true, // JavaScript in the browser cannot read it → safe from XSS token theft
  secure: isProduction, // HTTPS only in production
  // Client and server live on different domains in production (e.g. Vercel + Render),
  // and cross-site cookies need sameSite "none" (which requires secure: true).
  sameSite: isProduction ? ("none" as const) : ("lax" as const),
};

export function setAuthCookie(res: Response, token: string) {
  res.cookie(TOKEN_COOKIE, token, { ...cookieOptions, maxAge: SEVEN_DAYS_MS });
}

export function clearAuthCookie(res: Response) {
  res.clearCookie(TOKEN_COOKIE, cookieOptions);
}

export function getTokenFromCookies(cookies: Record<string, string> | undefined) {
  return cookies?.[TOKEN_COOKIE];
}
