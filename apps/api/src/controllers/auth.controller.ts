import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import {
  getAuthenticatedProfile,
  loginWithCredentials,
  revokeUserSessions,
} from "../services/auth.service.js";
import {
  CSRF_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  generateCsrfToken,
} from "../utils/jwt.js";
import { sendSuccess } from "../utils/response.js";

function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.COOKIE_SAME_SITE,
    path: "/",
    maxAge: env.cookieMaxAgeMs,
  };
}

function csrfCookieOptions() {
  return {
    httpOnly: false, // readable by frontend JS to send in X-CSRF-Token header
    secure: env.cookieSecure,
    sameSite: env.COOKIE_SAME_SITE,
    path: "/",
    maxAge: env.cookieMaxAgeMs,
  };
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password } = req.body as { email: string; password: string };
    const result = await loginWithCredentials(email, password);
    const csrfToken = generateCsrfToken();

    res.cookie(SESSION_COOKIE_NAME, result.token, sessionCookieOptions());
    res.cookie(CSRF_COOKIE_NAME, csrfToken, csrfCookieOptions());

    return sendSuccess(res, {
      user: result.user,
      organisation: result.organisation,
      csrfToken,
    });
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.auth!;
    const profile = await getAuthenticatedProfile(
      auth.userId,
      auth.organisationId,
      auth.membershipId,
    );

    // Ensure CSRF cookie exists on active session restore
    let csrfToken = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
    if (!csrfToken) {
      csrfToken = generateCsrfToken();
      res.cookie(CSRF_COOKIE_NAME, csrfToken, csrfCookieOptions());
    }

    return sendSuccess(res, {
      user: profile.user,
      organisation: profile.organisation,
      csrfToken,
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    if (req.auth) {
      await revokeUserSessions(req.auth.userId);
    }

    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: env.cookieSecure,
      sameSite: env.COOKIE_SAME_SITE,
      path: "/",
    });
    res.clearCookie(CSRF_COOKIE_NAME, {
      httpOnly: false,
      secure: env.cookieSecure,
      sameSite: env.COOKIE_SAME_SITE,
      path: "/",
    });

    return sendSuccess(res, { loggedOut: true });
  } catch (err) {
    next(err);
  }
}
