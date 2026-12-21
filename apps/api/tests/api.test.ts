import crypto from "crypto";
import { execSync } from "child_process";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const testDbUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://nitinkumar@127.0.0.1:5432/project_change_desk_test?schema=public";

// Configure isolated test environment BEFORE importing app / env module
const TEST_JWT_SECRET = crypto.randomBytes(48).toString("base64url");
const TEST_PASSWORD = `TestPass!${crypto.randomBytes(6).toString("hex")}`;

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = testDbUrl;
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.JWT_ISSUER = "project-change-desk-api-test";
process.env.JWT_AUDIENCE = "project-change-desk-web-test";
process.env.LOG_LEVEL = "error";

const { createApp } = await import("../src/app.js");
const { disconnectPrisma } = await import("../src/config/prisma.js");
const { seedDatabase } = await import("../prisma/seed.js");
const { SESSION_COOKIE_NAME, CSRF_COOKIE_NAME } = await import(
  "../src/utils/jwt.js"
);

const app = createApp();
const testPrisma = new PrismaClient({ datasources: { db: { url: testDbUrl } } });

function extractCookieValue(
  setCookieHeaders: string[] | undefined,
  name: string,
): string | undefined {
  if (!setCookieHeaders) return undefined;
  for (const header of setCookieHeaders) {
    const [pair] = header.split(";");
    if (pair.startsWith(`${name}=`)) {
      return pair.slice(name.length + 1);
    }
  }
  return undefined;
}

async function loginAs(email: string, password = TEST_PASSWORD) {
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email, password });

  const cookies = res.headers["set-cookie"] as unknown as string[] | undefined;
  const sessionToken = extractCookieValue(cookies, SESSION_COOKIE_NAME);
  const csrfToken = extractCookieValue(cookies, CSRF_COOKIE_NAME);

  return { res, sessionToken, csrfToken, cookieHeader: cookies ?? [] };
}

describe("Project Change Desk API — Phase 2 Security & Integration Tests", () => {
  beforeAll(async () => {
    // Apply migrations cleanly to the dedicated test database only
    execSync("npx prisma migrate deploy", {
      cwd: path.resolve(__dirname, ".."),
      env: { ...process.env, DATABASE_URL: testDbUrl },
      stdio: "pipe",
    });

    // Reset test database tables cleanly (reverse FK order)
    await testPrisma.auditLog.deleteMany();
    await testPrisma.notification.deleteMany();
    await testPrisma.reviewDecision.deleteMany();
    await testPrisma.departmentImpact.deleteMany();
    await testPrisma.detectedChange.deleteMany();
    await testPrisma.documentClause.deleteMany();
    await testPrisma.documentVersion.deleteMany();
    await testPrisma.document.deleteMany();
    await testPrisma.project.deleteMany();
    await testPrisma.membership.deleteMany();
    await testPrisma.user.deleteMany();
    await testPrisma.organisation.deleteMany();

    await seedDatabase(testPrisma, TEST_PASSWORD);
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
    await disconnectPrisma();
  });

  describe("Health & Safe Responses", () => {
    it("reports healthy status with database connectivity", async () => {
      const res = await request(app).get("/api/health");
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ status: "ok", database: "connected" });
      expect(res.headers["x-request-id"]).toBeTruthy();
      expect(res.headers["x-powered-by"]).toBeUndefined();
    });
  });

  describe("Authentication & Session Security", () => {
    it("authenticates a valid user with HTTP-only JWT cookie and hides passwordHash", async () => {
      const { res, sessionToken, csrfToken } = await loginAs(
        "alpha.reviewer@cedar.example",
      );

      expect(res.status).toBe(200);
      expect(sessionToken).toBeTruthy();
      expect(csrfToken).toBeTruthy();

      const setCookies = res.headers["set-cookie"] as unknown as string[];
      const sessionCookieHeader = setCookies.find((c) =>
        c.startsWith(`${SESSION_COOKIE_NAME}=`),
      );
      expect(sessionCookieHeader).toContain("HttpOnly");
      expect(sessionCookieHeader).toContain("SameSite=Lax");

      expect(res.body.data.user.email).toBe("alpha.reviewer@cedar.example");
      expect(res.body.data.user.role).toBe("reviewer");
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(res.body.data.user.tokenVersion).toBeUndefined();
      expect(res.body.data.organisation.id).toBe("org-alpha");

      const meRes = await request(app)
        .get("/api/auth/me")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${sessionToken}`]);

      expect(meRes.status).toBe(200);
      expect(meRes.body.data.user.id).toBe("usr-alpha-reviewer");
    });

    it("rejects wrong password and unknown email with the same generic 401 message", async () => {
      const wrongPass = await request(app)
        .post("/api/auth/login")
        .send({ email: "alpha.reviewer@cedar.example", password: "wrong-password" });
      const unknownEmail = await request(app)
        .post("/api/auth/login")
        .send({ email: "nonexistent@example.com", password: "wrong-password" });

      expect(wrongPass.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(wrongPass.body.error.message).toBe(unknownEmail.body.error.message);
      expect(wrongPass.body.error.requestId).toBeTruthy();
    });

    it("rejects missing, forged, and expired tokens with 401", async () => {
      const missing = await request(app).get("/api/projects");
      expect(missing.status).toBe(401);

      const forged = await request(app)
        .get("/api/auth/me")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=not-a-valid-jwt`]);
      expect(forged.status).toBe(401);

      const expiredToken = jwt.sign(
        {
          orgId: "org-alpha",
          membershipId: "mem-alpha-reviewer",
          role: "reviewer",
          tv: 0,
        },
        TEST_JWT_SECRET,
        {
          algorithm: "HS256",
          subject: "usr-alpha-reviewer",
          issuer: process.env.JWT_ISSUER,
          audience: process.env.JWT_AUDIENCE,
          expiresIn: -10,
        },
      );
      const expired = await request(app)
        .get("/api/auth/me")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${expiredToken}`]);
      expect(expired.status).toBe(401);
    });

    it("revokes session server-side on logout and enforces CSRF header", async () => {
      const { sessionToken, csrfToken } = await loginAs(
        "alpha.sales@cedar.example",
      );

      // Logout without CSRF token is rejected
      const noCsrf = await request(app)
        .post("/api/auth/logout")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${sessionToken}`]);
      expect(noCsrf.status).toBe(403);

      // Logout with matching CSRF token succeeds
      const logoutRes = await request(app)
        .post("/api/auth/logout")
        .set("Cookie", [
          `${SESSION_COOKIE_NAME}=${sessionToken}`,
          `${CSRF_COOKIE_NAME}=${csrfToken}`,
        ])
        .set("X-CSRF-Token", csrfToken!);
      expect(logoutRes.status).toBe(200);

      // Replaying the revoked JWT cookie now returns 401
      const replay = await request(app)
        .get("/api/auth/me")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${sessionToken}`]);
      expect(replay.status).toBe(401);
    });

    it("rejects users without an active membership", async () => {
      await testPrisma.membership.update({
        where: { id: "mem-alpha-sales" },
        data: { isActive: false },
      });

      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "alpha.sales@cedar.example", password: TEST_PASSWORD });
      expect(res.status).toBe(401);

      // Restore for cleanliness
      await testPrisma.membership.update({
        where: { id: "mem-alpha-sales" },
        data: { isActive: true },
      });
    });
  });

  describe("Multi-Tenant Isolation (Application & Database Level)", () => {
    it("allows Alpha Designer to access Alpha project, documents, and versions", async () => {
      const { sessionToken } = await loginAs("alpha.designer@cedar.example");

      const projectsRes = await request(app)
        .get("/api/projects")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${sessionToken}`]);
      expect(projectsRes.status).toBe(200);
      expect(projectsRes.body.data.projects.map((p: { id: string }) => p.id)).toEqual([
        "prj-cedar-heights",
      ]);

      const projRes = await request(app)
        .get("/api/projects/prj-cedar-heights")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${sessionToken}`]);
      expect(projRes.status).toBe(200);

      const docsRes = await request(app)
        .get("/api/projects/prj-cedar-heights/documents")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${sessionToken}`]);
      expect(docsRes.status).toBe(200);
      expect(docsRes.body.data.documents).toHaveLength(1);

      const versionsRes = await request(app)
        .get("/api/documents/doc-cedar-brief/versions")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${sessionToken}`]);
      expect(versionsRes.status).toBe(200);
      expect(versionsRes.body.data.versions).toHaveLength(2);
    });

    it("blocks Beta Reviewer from reading or modifying any Alpha resource", async () => {
      const { sessionToken, csrfToken } = await loginAs(
        "beta.reviewer@maple.example",
      );

      // Project list contains ONLY Maple Court
      const projectsRes = await request(app)
        .get("/api/projects?organisationId=org-alpha")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${sessionToken}`]);
      expect(projectsRes.status).toBe(200);
      expect(projectsRes.body.data.projects.map((p: { id: string }) => p.id)).toEqual([
        "prj-maple-court",
      ]);

      // Direct Alpha resource reads return 404
      for (const path of [
        "/api/projects/prj-cedar-heights",
        "/api/projects/prj-cedar-heights/documents",
        "/api/documents/doc-cedar-brief",
        "/api/documents/doc-cedar-brief/versions",
      ]) {
        const res = await request(app)
          .get(path)
          .set("Cookie", [`${SESSION_COOKIE_NAME}=${sessionToken}`]);
        expect(res.status).toBe(404);
      }

      // Direct Alpha mutation attempts return 404
      const decideAlpha = await request(app)
        .post("/api/changes/chg-cedar-facade/decision")
        .set("Cookie", [
          `${SESSION_COOKIE_NAME}=${sessionToken}`,
          `${CSRF_COOKIE_NAME}=${csrfToken}`,
        ])
        .set("X-CSRF-Token", csrfToken!)
        .send({
          decision: "approved",
          comment: "Cross-tenant attempt",
          organisationId: "org-alpha",
        });
      expect(decideAlpha.status).toBe(404);

      const notifyAlpha = await request(app)
        .patch("/api/notifications/ntf-alpha-1/read")
        .set("Cookie", [
          `${SESSION_COOKIE_NAME}=${sessionToken}`,
          `${CSRF_COOKIE_NAME}=${csrfToken}`,
        ])
        .set("X-CSRF-Token", csrfToken!);
      expect(notifyAlpha.status).toBe(404);
    });

    it("enforces cross-organisation integrity via PostgreSQL composite foreign keys", async () => {
      await expect(
        testPrisma.document.create({
          data: {
            id: "doc-cross-tenant-should-fail",
            organisationId: "org-beta",
            projectId: "prj-cedar-heights", // belongs to org-alpha!
            title: "Invalid Cross-Tenant Document",
            category: "PROJECT_BRIEF",
          },
        }),
      ).rejects.toThrow();
    });
  });

  describe("Role-Based Permissions & Approval Workflow", () => {
    it("blocks Designer and Marketing from approving changes", async () => {
      for (const email of [
        "alpha.designer@cedar.example",
        "alpha.marketing@cedar.example",
      ]) {
        const { sessionToken, csrfToken } = await loginAs(email);
        const res = await request(app)
          .post("/api/changes/chg-cedar-facade/decision")
          .set("Cookie", [
            `${SESSION_COOKIE_NAME}=${sessionToken}`,
            `${CSRF_COOKIE_NAME}=${csrfToken}`,
          ])
          .set("X-CSRF-Token", csrfToken!)
          .send({ decision: "approved", comment: "Unauthorized attempt" });

        expect(res.status).toBe(403);
      }
    });

    it("shows Marketing only approved changes and allows Reviewer to approve once", async () => {
      // Before approval, Marketing sees 0 detected changes
      const marketingBefore = await loginAs("alpha.marketing@cedar.example");
      const overviewBefore = await request(app)
        .get("/api/workspace/overview")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${marketingBefore.sessionToken}`]);
      expect(overviewBefore.status).toBe(200);
      expect(overviewBefore.body.data.detectedChanges).toHaveLength(0);

      // Reviewer approves facade change
      const reviewer = await loginAs("alpha.reviewer@cedar.example");
      const approveRes = await request(app)
        .post("/api/changes/chg-cedar-facade/decision")
        .set("Cookie", [
          `${SESSION_COOKIE_NAME}=${reviewer.sessionToken}`,
          `${CSRF_COOKIE_NAME}=${reviewer.csrfToken}`,
        ])
        .set("X-CSRF-Token", reviewer.csrfToken!)
        .send({
          decision: "approved",
          comment: "Terracotta cladding approved for Cedar Heights entrance.",
        });
      expect(approveRes.status).toBe(201);
      expect(approveRes.body.data.change.status).toBe("approved");
      expect(approveRes.body.data.decision.decision).toBe("approved");

      // Second decision on same change returns 409 Conflict
      const duplicate = await request(app)
        .post("/api/changes/chg-cedar-facade/decision")
        .set("Cookie", [
          `${SESSION_COOKIE_NAME}=${reviewer.sessionToken}`,
          `${CSRF_COOKIE_NAME}=${reviewer.csrfToken}`,
        ])
        .set("X-CSRF-Token", reviewer.csrfToken!)
        .send({ decision: "rejected", comment: "Duplicate attempt" });
      expect(duplicate.status).toBe(409);

      // Marketing now sees ONLY the approved facade change and gets notified
      const overviewAfter = await request(app)
        .get("/api/workspace/overview")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${marketingBefore.sessionToken}`]);
      expect(overviewAfter.status).toBe(200);
      expect(
        overviewAfter.body.data.detectedChanges.map((c: { id: string }) => c.id),
      ).toEqual(["chg-cedar-facade"]);
      expect(
        overviewAfter.body.data.notifications.some(
          (n: { type: string }) => n.type === "change_approved",
        ),
      ).toBe(true);
    });
  });

  describe("Validation & Safe Error Handling", () => {
    it("returns structured 400 errors on invalid input without leaking internals", async () => {
      const badLogin = await request(app)
        .post("/api/auth/login")
        .send({ email: "not-an-email", password: "" });
      expect(badLogin.status).toBe(400);
      expect(badLogin.body.error.code).toBe("BAD_REQUEST");
      expect(badLogin.body.error.requestId).toBeTruthy();
      expect(badLogin.body.error.stack).toBeUndefined();

      const badJson = await request(app)
        .post("/api/auth/login")
        .set("Content-Type", "application/json")
        .send("{bad-json");
      expect(badJson.status).toBe(400);
      expect(badJson.body.error.code).toBe("INVALID_JSON");

      const { sessionToken } = await loginAs("alpha.reviewer@cedar.example");
      const badId = await request(app)
        .get("/api/projects/bad$id!")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${sessionToken}`]);
      expect(badId.status).toBe(400);
    });
  });
});
