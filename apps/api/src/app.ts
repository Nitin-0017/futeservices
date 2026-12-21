import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { apiRateLimiter } from "./middleware/rateLimit.js";
import { requestContext } from "./middleware/requestContext.js";
import { apiRouter } from "./routes/index.js";
import { ForbiddenError } from "./utils/errors.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");

  if (env.trustProxy !== false) {
    app.set("trust proxy", env.trustProxy);
  }

  app.use(
    helmet({
      contentSecurityPolicy: false, // API serves JSON only
      crossOriginResourcePolicy: { policy: "same-site" },
      frameguard: { action: "deny" },
      referrerPolicy: { policy: "no-referrer" },
      hsts: env.isProduction
        ? { maxAge: 31536000, includeSubDomains: true }
        : false,
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        // Allow same-origin / server-to-server requests with no Origin header
        if (!origin) return callback(null, true);
        if (env.allowedOrigins.includes(origin)) return callback(null, true);
        return callback(new ForbiddenError("Origin not allowed."));
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "X-CSRF-Token", "X-Request-Id"],
    }),
  );

  app.use(express.json({ limit: env.BODY_LIMIT }));
  app.use(express.urlencoded({ extended: false, limit: env.BODY_LIMIT }));
  app.use(cookieParser());
  app.use(requestContext);

  app.use("/api", apiRateLimiter, apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
