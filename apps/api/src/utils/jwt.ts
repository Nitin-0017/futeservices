import crypto from "crypto";
import jwt, { type SignOptions } from "jsonwebtoken";
import type { Role } from "@prisma/client";
import { env } from "../config/env.js";

export interface SessionTokenPayload {
  sub: string;
  orgId: string;
  membershipId: string;
  role: Role;
  tv: number;
  jti: string;
  iss: string;
  aud: string;
  iat?: number;
  exp?: number;
}

export const SESSION_COOKIE_NAME = "pcd_session";
export const CSRF_COOKIE_NAME = "pcd_csrf";

export function signSessionToken(params: {
  userId: string;
  organisationId: string;
  membershipId: string;
  role: Role;
  tokenVersion: number;
}): { token: string; jti: string } {
  const jti = crypto.randomUUID();
  const payload = {
    orgId: params.organisationId,
    membershipId: params.membershipId,
    role: params.role,
    tv: params.tokenVersion,
  };

  const options: SignOptions = {
    algorithm: "HS256",
    subject: params.userId,
    jwtid: jti,
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  };

  const token = jwt.sign(payload, env.JWT_SECRET, options);
  return { token, jti };
}

export function verifySessionToken(token: string): SessionTokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET, {
    algorithms: ["HS256"],
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });

  if (
    typeof decoded !== "object" ||
    decoded === null ||
    typeof decoded.sub !== "string" ||
    typeof decoded.orgId !== "string" ||
    typeof decoded.membershipId !== "string" ||
    typeof decoded.role !== "string" ||
    typeof decoded.tv !== "number"
  ) {
    throw new Error("Malformed session token claims");
  }

  return decoded as SessionTokenPayload;
}

export function generateCsrfToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}
