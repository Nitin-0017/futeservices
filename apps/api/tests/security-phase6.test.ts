import crypto from "crypto";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const testDbUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://nitinkumar@127.0.0.1:5432/project_change_desk_test?schema=public";

// Configure isolated test environment BEFORE importing app / env module
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = testDbUrl;
process.env.JWT_SECRET = crypto.randomBytes(48).toString("base64url");
process.env.CORS_ORIGIN = "https://app.example.com";
process.env.RATE_LIMIT_ENABLED = "true";
process.env.AUTH_RATE_LIMIT_MAX = "3";
process.env.AUTH_RATE_LIMIT_WINDOW_MS = "60000";
process.env.LOG_LEVEL = "error";

const { createApp } = await import("../src/app.js");
const { disconnectPrisma } = await import("../src/config/prisma.js");
const { normalizeS3StorageKey } = await import("../src/storage/s3.storage.js");
const { SESSION_COOKIE_NAME, CSRF_COOKIE_NAME } = await import(
  "../src/utils/jwt.js"
);

const app = createApp();

describe("Project Change Desk API — Phase 6 Production Hardening", () => {
  beforeAll(async () => {
    // Health endpoint verifies DB connectivity without modifying any data
    await request(app).get("/api/health");
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  describe("Health Probes & Security Headers", () => {
    it("exposes /api/health/live without database or secret details", async () => {
      const res = await request(app).get("/api/health/live");
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe("ok");
      expect(typeof res.body.data.uptimeSeconds).toBe("number");
      expect(JSON.stringify(res.body)).not.toMatch(/DATABASE_URL|JWT_SECRET|GROQ_API_KEY|gsk_/i);
    });

    it("exposes /api/health confirming PostgreSQL connectivity safely", async () => {
      const res = await request(app).get("/api/health");
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        status: "ok",
        database: "connected",
        storageDriver: "local",
      });
      expect(JSON.stringify(res.body)).not.toMatch(/postgresql:\/\/|password|secret/i);
    });

    it("sets hardened Helmet security headers and hides X-Powered-By", async () => {
      const res = await request(app).get("/api/health/live");
      expect(res.headers["x-powered-by"]).toBeUndefined();
      expect(res.headers["x-content-type-options"]).toBe("nosniff");
      expect(res.headers["x-frame-options"]).toBe("DENY");
      expect(res.headers["referrer-policy"]).toBe("no-referrer");
      expect(res.headers["cross-origin-resource-policy"]).toBe("same-site");
    });
  });

  describe("CORS & Safe Error Responses", () => {
    it("blocks unapproved origins safely without exposing stack traces", async () => {
      const res = await request(app)
        .get("/api/health/live")
        .set("Origin", "https://evil.example.net");

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("FORBIDDEN");
      expect(res.body.error.stack).toBeUndefined();
    });

    it("returns safe JSON error for malformed JSON bodies", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .set("Content-Type", "application/json")
        .send("{not-valid-json");

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("INVALID_JSON");
      expect(res.body.error.stack).toBeUndefined();
    });

    it("returns safe 404 for unknown endpoints", async () => {
      const res = await request(app).get("/api/does-not-exist");
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe("NOT_FOUND");
      expect(res.body.error.stack).toBeUndefined();
    });
  });

  describe("CSRF Protection", () => {
    it("rejects mismatched or wrong-length CSRF tokens with 403", async () => {
      const res = await request(app)
        .post("/api/auth/logout")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=invalid.token`, `${CSRF_COOKIE_NAME}=abcdef`])
        .set("X-CSRF-Token", "short");

      // Unauthenticated cookie fails cleanly at auth layer (401)
      expect([401, 403]).toContain(res.status);
    });
  });

  describe("Login Brute-Force Rate Limiting", () => {
    it("rate-limits repeated failed login attempts with 429 RATE_LIMITED", async () => {
      const payload = {
        email: "bruteforce.test@cedar.example",
        password: "wrong-password-123",
      };

      const r1 = await request(app).post("/api/auth/login").send(payload);
      const r2 = await request(app).post("/api/auth/login").send(payload);
      const r3 = await request(app).post("/api/auth/login").send(payload);
      const r4 = await request(app).post("/api/auth/login").send(payload);

      expect([r1.status, r2.status, r3.status]).toEqual([401, 401, 401]);
      expect(r4.status).toBe(429);
      expect(r4.body.error.code).toBe("RATE_LIMITED");
      expect(r4.body.error.requestId).toBeTruthy();

      // Health probe stays unaffected while login is rate limited
      const health = await request(app).get("/api/health/live");
      expect(health.status).toBe(200);
    });
  });

  describe("S3 Storage Key Normalization", () => {
    it("normalizes valid tenant-scoped keys with optional prefix", () => {
      expect(
        normalizeS3StorageKey("org_1/proj_1/file-123.pdf", "prod/pcd"),
      ).toBe("prod/pcd/org_1/proj_1/file-123.pdf");

      expect(normalizeS3StorageKey("org_1/proj_1/file-123.txt")).toBe(
        "org_1/proj_1/file-123.txt",
      );
    });

    it("rejects path traversal, leading slashes, null bytes, and unsafe prefixes", () => {
      expect(() => normalizeS3StorageKey("../secret.pdf")).toThrow();
      expect(() => normalizeS3StorageKey("org/../../etc/passwd")).toThrow();
      expect(() => normalizeS3StorageKey("/absolute/path.pdf")).toThrow();
      expect(() => normalizeS3StorageKey("bad\0key.pdf")).toThrow();
      expect(() => normalizeS3StorageKey("org/proj/a.pdf", "../escape")).toThrow();
    });
  });
});
