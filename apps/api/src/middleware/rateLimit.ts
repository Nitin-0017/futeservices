import { rateLimit } from "express-rate-limit";
import type { Request, Response } from "express";
import { env } from "../config/env.js";
import { sendError } from "../utils/response.js";

function rateLimitHandler(message: string) {
  return (req: Request, res: Response) => {
    return sendError(
      res,
      429,
      "RATE_LIMITED",
      message,
      req.requestId ?? "unknown",
    );
  };
}

/**
 * Brute-force protection on login attempts.
 * Counts failed attempts so legitimate office logins behind shared IPs are unaffected.
 */
export const authRateLimiter = rateLimit({
  windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
  limit: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip: () => !env.RATE_LIMIT_ENABLED,
  handler: rateLimitHandler(
    "Too many sign-in attempts. Please wait a few minutes and try again.",
  ),
});

/**
 * Rate limit for expensive AI document comparison requests.
 */
export const aiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.AI_RATE_LIMIT_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: () => !env.RATE_LIMIT_ENABLED,
  handler: rateLimitHandler(
    "Too many AI comparison requests. Please wait and try again shortly.",
  ),
});

/**
 * Rate limit for document and version uploads.
 */
export const uploadRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.UPLOAD_RATE_LIMIT_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: () => !env.RATE_LIMIT_ENABLED,
  handler: rateLimitHandler(
    "Too many upload requests. Please wait and try again shortly.",
  ),
});

/**
 * Baseline rate limit across general API endpoints (exempts health probes).
 */
export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.API_RATE_LIMIT_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: (req) =>
    !env.RATE_LIMIT_ENABLED ||
    req.path === "/health" ||
    req.path === "/health/live",
  handler: rateLimitHandler(
    "Too many requests. Please slow down and try again shortly.",
  ),
});
