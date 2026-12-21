import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";
import type { Role } from "@prisma/client";
import { prisma } from "../config/prisma.js";
import { ForbiddenError, UnauthorizedError } from "../utils/errors.js";
import {
  CSRF_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "../utils/jwt.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Verifies the HTTP-only session cookie JWT, checks server-side tokenVersion
 * for logout invalidation, and loads the user's active organisation Membership.
 * Organisation identity always originates from the verified DB membership,
 * never from client-supplied headers, params, or body fields.
 */
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (!token || typeof token !== "string") {
      throw new UnauthorizedError("Authentication required.");
    }

    let payload;
    try {
      payload = verifySessionToken(token);
    } catch {
      throw new UnauthorizedError("Invalid or expired session.");
    }

    const membership = await prisma.membership.findFirst({
      where: {
        id: payload.membershipId,
        userId: payload.sub,
        organisationId: payload.orgId,
        isActive: true,
        user: {
          isActive: true,
          tokenVersion: payload.tv,
        },
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            title: true,
            initials: true,
            tokenVersion: true,
          },
        },
      },
    });

    if (!membership) {
      throw new UnauthorizedError("Session is no longer active.");
    }

    req.auth = {
      userId: membership.user.id,
      email: membership.user.email,
      name: membership.user.name,
      title: membership.user.title,
      initials: membership.user.initials,
      organisationId: membership.organisationId,
      membershipId: membership.id,
      role: membership.role,
      department: membership.department,
      tokenVersion: membership.user.tokenVersion,
    };

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Double-submit CSRF protection for state-changing requests authenticated via cookies.
 */
export function verifyCsrf(req: Request, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    return next();
  }

  const csrfCookie = req.cookies?.[CSRF_COOKIE_NAME];
  const csrfHeader = req.header("x-csrf-token");

  if (
    !csrfCookie ||
    typeof csrfCookie !== "string" ||
    !csrfHeader ||
    typeof csrfHeader !== "string"
  ) {
    return next(new ForbiddenError("Invalid or missing CSRF token."));
  }

  const cookieBuf = Buffer.from(csrfCookie, "utf8");
  const headerBuf = Buffer.from(csrfHeader, "utf8");
  if (
    cookieBuf.length !== headerBuf.length ||
    !crypto.timingSafeEqual(cookieBuf, headerBuf)
  ) {
    return next(new ForbiddenError("Invalid or missing CSRF token."));
  }

  next();
}

export function requireRole(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(new UnauthorizedError("Authentication required."));
    }

    if (!allowedRoles.includes(req.auth.role)) {
      return next(
        new ForbiddenError("You do not have permission to perform this action."),
      );
    }

    next();
  };
}
