import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { AppError, NotFoundError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";
import { sendError } from "../utils/response.js";

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction) {
  next(new NotFoundError("The requested endpoint does not exist."));
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
) {
  const requestId = req.requestId ?? "unknown";

  if (err instanceof AppError) {
    return sendError(
      res,
      err.statusCode,
      err.code,
      err.message,
      requestId,
      err.details,
    );
  }

  if (err instanceof ZodError) {
    return sendError(
      res,
      400,
      "VALIDATION_ERROR",
      "Request validation failed.",
      requestId,
      err.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    );
  }

  // Handle malformed JSON body from express.json()
  if (
    err instanceof SyntaxError &&
    typeof err === "object" &&
    "status" in err &&
    (err as { status?: number }).status === 400
  ) {
    return sendError(
      res,
      400,
      "INVALID_JSON",
      "Request body contains invalid JSON.",
      requestId,
    );
  }

  // Map known Prisma errors safely without leaking schema or SQL details
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    logger.warn("prisma_known_error", {
      requestId,
      code: err.code,
      path: req.originalUrl,
    });

    if (err.code === "P2025") {
      return sendError(res, 404, "NOT_FOUND", "Resource not found.", requestId);
    }
    if (err.code === "P2002") {
      return sendError(
        res,
        409,
        "CONFLICT",
        "A record with these unique values already exists.",
        requestId,
      );
    }
    return sendError(
      res,
      400,
      "BAD_REQUEST",
      "The request could not be processed.",
      requestId,
    );
  }

  logger.error("unhandled_error", {
    requestId,
    method: req.method,
    path: req.originalUrl,
    errorName: err instanceof Error ? err.name : "UnknownError",
    errorMessage: err instanceof Error ? err.message : String(err),
  });

  return sendError(
    res,
    500,
    "INTERNAL_SERVER_ERROR",
    "An unexpected error occurred.",
    requestId,
  );
}
