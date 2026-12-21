import crypto from "crypto";
import { execSync } from "child_process";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const testDbUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://nitinkumar@127.0.0.1:5432/project_change_desk_test?schema=public";

const TEST_JWT_SECRET = crypto.randomBytes(48).toString("base64url");
const TEST_PASSWORD = `RevTest!${crypto.randomBytes(6).toString("hex")}`;
const tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), "pcd-rev-test-"));

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = testDbUrl;
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.JWT_ISSUER = "project-change-desk-api-test";
process.env.JWT_AUDIENCE = "project-change-desk-web-test";
process.env.LOCAL_UPLOAD_DIR = tempStorageDir;
process.env.LOG_LEVEL = "error";

const { createApp } = await import("../src/app.js");
const { disconnectPrisma } = await import("../src/config/prisma.js");
const { seedDatabase } = await import("../prisma/seed.js");
const { SESSION_COOKIE_NAME, CSRF_COOKIE_NAME } = await import(
  "../src/utils/jwt.js"
);
const { LocalFileStorage } = await import("../src/storage/local.storage.js");
const { setDocumentStorageForTests } = await import("../src/storage/index.js");

const app = createApp();
const testPrisma = new PrismaClient({ datasources: { db: { url: testDbUrl } } });

function extractCookie(setCookieHeaders: string[] | undefined, name: string) {
  if (!setCookieHeaders) return undefined;
  for (const header of setCookieHeaders) {
    const [pair] = header.split(";");
    if (pair.startsWith(`${name}=`)) {
      return pair.slice(name.length + 1);
    }
  }
  return undefined;
}

async function loginAs(email: string) {
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email, password: TEST_PASSWORD });
  const cookies = res.headers["set-cookie"] as unknown as string[] | undefined;
  return {
    sessionToken: extractCookie(cookies, SESSION_COOKIE_NAME)!,
    csrfToken: extractCookie(cookies, CSRF_COOKIE_NAME)!,
  };
}

function authCookies(sessionToken: string, csrfToken: string) {
  return [
    `${SESSION_COOKIE_NAME}=${sessionToken}`,
    `${CSRF_COOKIE_NAME}=${csrfToken}`,
  ];
}

describe("Project Change Desk API — Phase 5 Review Desk & Approval Workflow", () => {
  beforeAll(async () => {
    setDocumentStorageForTests(new LocalFileStorage(tempStorageDir));

    execSync("npx prisma migrate deploy", {
      cwd: path.resolve(__dirname, ".."),
      env: { ...process.env, DATABASE_URL: testDbUrl },
      stdio: "pipe",
    });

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

    await seedDatabase(testPrisma, TEST_PASSWORD, {
      storageBaseDir: tempStorageDir,
    });

    // Remove Sales impact from clubhouse change so we can verify Marketing-only visibility
    await testPrisma.departmentImpact.deleteMany({
      where: {
        changeId: "chg-cedar-clubhouse",
        department: "Sales",
      },
    });
  });

  afterAll(async () => {
    setDocumentStorageForTests(null);
    await testPrisma.$disconnect();
    await disconnectPrisma();
    await fs.rm(tempStorageDir, { recursive: true, force: true });
  });

  it("blocks unauthenticated users and restricts /review-desk/history and decision mutations by role", async () => {
    const unauthQueue = await request(app).get("/api/changes");
    expect(unauthQueue.status).toBe(401);

    const unauthHistory = await request(app).get("/api/review-desk/history");
    expect(unauthHistory.status).toBe(401);

    for (const email of [
      "alpha.designer@cedar.example",
      "alpha.marketing@cedar.example",
      "alpha.sales@cedar.example",
    ]) {
      const auth = await loginAs(email);
      const res = await request(app)
        .post("/api/changes/chg-cedar-facade/decision")
        .set("Cookie", authCookies(auth.sessionToken, auth.csrfToken))
        .set("X-CSRF-Token", auth.csrfToken)
        .send({ decision: "approved", comment: "Unauthorized attempt" });
      expect(res.status).toBe(403);
    }

    // Marketing and Sales cannot read review history
    for (const email of [
      "alpha.marketing@cedar.example",
      "alpha.sales@cedar.example",
    ]) {
      const auth = await loginAs(email);
      const histRes = await request(app)
        .get("/api/review-desk/history")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${auth.sessionToken}`]);
      expect(histRes.status).toBe(403);
    }
  });

  it("supports queue filtering and search for Reviewer", async () => {
    const reviewer = await loginAs("alpha.reviewer@cedar.example");

    const pendingRes = await request(app)
      .get("/api/changes?status=pending")
      .set("Cookie", [`${SESSION_COOKIE_NAME}=${reviewer.sessionToken}`]);
    expect(pendingRes.status).toBe(200);
    expect(pendingRes.body.data.changes).toHaveLength(3);

    const searchRes = await request(app)
      .get("/api/changes?status=pending&search=Terracotta")
      .set("Cookie", [`${SESSION_COOKIE_NAME}=${reviewer.sessionToken}`]);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.changes).toHaveLength(1);
    expect(searchRes.body.data.changes[0].id).toBe("chg-cedar-facade");

    const deptRes = await request(app)
      .get("/api/changes?status=pending&department=Sales")
      .set("Cookie", [`${SESSION_COOKIE_NAME}=${reviewer.sessionToken}`]);
    expect(deptRes.status).toBe(200);
    const ids = deptRes.body.data.changes.map((c: { id: string }) => c.id).sort();
    expect(ids).toEqual(["chg-cedar-facade", "chg-cedar-opening"]);
  });

  it("requires a meaningful rejection reason and allows optional approval comment", async () => {
    const reviewer = await loginAs("alpha.reviewer@cedar.example");

    const emptyReject = await request(app)
      .post("/api/changes/chg-cedar-opening/decision")
      .set("Cookie", authCookies(reviewer.sessionToken, reviewer.csrfToken))
      .set("X-CSRF-Token", reviewer.csrfToken)
      .send({ decision: "rejected", comment: " " });
    expect(emptyReject.status).toBe(400);

    const shortReject = await request(app)
      .post("/api/changes/chg-cedar-opening/decision")
      .set("Cookie", authCookies(reviewer.sessionToken, reviewer.csrfToken))
      .set("X-CSRF-Token", reviewer.csrfToken)
      .send({ decision: "rejected", comment: "no" });
    expect(shortReject.status).toBe(400);

    // Approve clubhouse change (Marketing-only impact) WITH NO comment (optional)
    const approveClubhouse = await request(app)
      .post("/api/changes/chg-cedar-clubhouse/decision")
      .set("Cookie", authCookies(reviewer.sessionToken, reviewer.csrfToken))
      .set("X-CSRF-Token", reviewer.csrfToken)
      .send({ decision: "approved", comment: "" });
    expect(approveClubhouse.status).toBe(201);
    expect(approveClubhouse.body.data.change.status).toBe("approved");
    expect(approveClubhouse.body.data.decision.reviewerName).toBe("David Chen");

    // Reject opening date change WITH valid reason
    const rejectOpening = await request(app)
      .post("/api/changes/chg-cedar-opening/decision")
      .set("Cookie", authCookies(reviewer.sessionToken, reviewer.csrfToken))
      .set("X-CSRF-Token", reviewer.csrfToken)
      .send({
        decision: "rejected",
        comment: "Gallery opening must remain 15 March per board schedule.",
      });
    expect(rejectOpening.status).toBe(201);
    expect(rejectOpening.body.data.change.status).toBe("rejected");

    // Duplicate & conflicting decisions rejected with 409
    const duplicate = await request(app)
      .post("/api/changes/chg-cedar-clubhouse/decision")
      .set("Cookie", authCookies(reviewer.sessionToken, reviewer.csrfToken))
      .set("X-CSRF-Token", reviewer.csrfToken)
      .send({ decision: "rejected", comment: "Trying to flip approved change" });
    expect(duplicate.status).toBe(409);

    const reApproveRejected = await request(app)
      .post("/api/changes/chg-cedar-opening/decision")
      .set("Cookie", authCookies(reviewer.sessionToken, reviewer.csrfToken))
      .set("X-CSRF-Token", reviewer.csrfToken)
      .send({ decision: "approved", comment: "Trying to flip rejected change" });
    expect(reApproveRejected.status).toBe(409);

    // Verify audit logs persisted for both decisions
    const auditLogs = await testPrisma.auditLog.findMany({
      where: { resourceId: { in: ["chg-cedar-clubhouse", "chg-cedar-opening"] } },
    });
    expect(auditLogs).toHaveLength(2);

    // Verify Designer received BOTH approved and rejected notifications
    const designerAuth = await loginAs("alpha.designer@cedar.example");
    const designerOverview = await request(app)
      .get("/api/workspace/overview")
      .set("Cookie", [`${SESSION_COOKIE_NAME}=${designerAuth.sessionToken}`]);
    const ntfTypes = designerOverview.body.data.notifications.map(
      (n: { type: string }) => n.type,
    );
    expect(ntfTypes).toContain("change_approved");
    expect(ntfTypes).toContain("change_rejected");

    // Verify Review History contains both decisions with reviewer identity & timestamps
    const historyRes = await request(app)
      .get("/api/review-desk/history")
      .set("Cookie", [`${SESSION_COOKIE_NAME}=${reviewer.sessionToken}`]);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data.history).toHaveLength(2);
  });

  it("enforces strict department visibility for Marketing and Sales across all endpoints", async () => {
    const marketing = await loginAs("alpha.marketing@cedar.example");
    const sales = await loginAs("alpha.sales@cedar.example");

    // Marketing sees approved clubhouse change (Marketing impact) ONLY — not pending facade, not rejected opening
    const mChanges = await request(app)
      .get("/api/changes?status=all")
      .set("Cookie", [`${SESSION_COOKIE_NAME}=${marketing.sessionToken}`]);
    expect(mChanges.status).toBe(200);
    expect(mChanges.body.data.changes.map((c: { id: string }) => c.id)).toEqual([
      "chg-cedar-clubhouse",
    ]);

    // Marketing cannot fetch pending or rejected change directly -> 404
    const mPending = await request(app)
      .get("/api/changes/chg-cedar-facade")
      .set("Cookie", [`${SESSION_COOKIE_NAME}=${marketing.sessionToken}`]);
    expect(mPending.status).toBe(404);

    const mRejected = await request(app)
      .get("/api/changes/chg-cedar-opening")
      .set("Cookie", [`${SESSION_COOKIE_NAME}=${marketing.sessionToken}`]);
    expect(mRejected.status).toBe(404);

    // Marketing overview does NOT leak rejected decisions or rejected notifications
    const mOverview = await request(app)
      .get("/api/workspace/overview")
      .set("Cookie", [`${SESSION_COOKIE_NAME}=${marketing.sessionToken}`]);
    expect(
      mOverview.body.data.reviewDecisions.every(
        (d: { decision: string }) => d.decision === "approved",
      ),
    ).toBe(true);
    expect(
      mOverview.body.data.notifications.some(
        (n: { type: string }) => n.type === "change_rejected",
      ),
    ).toBe(false);

    // Sales sees 0 changes (clubhouse only impacts Marketing; facade pending; opening rejected)
    const sChanges = await request(app)
      .get("/api/changes?status=all")
      .set("Cookie", [`${SESSION_COOKIE_NAME}=${sales.sessionToken}`]);
    expect(sChanges.status).toBe(200);
    expect(sChanges.body.data.changes).toHaveLength(0);

    // Sales did NOT receive approved clubhouse notification or rejected opening notification
    const sOverview = await request(app)
      .get("/api/workspace/overview")
      .set("Cookie", [`${SESSION_COOKIE_NAME}=${sales.sessionToken}`]);
    expect(
      sOverview.body.data.notifications.some(
        (n: { type: string }) =>
          n.type === "change_approved" || n.type === "change_rejected",
      ),
    ).toBe(false);
  });

  it("enforces Alpha/Beta tenant isolation on review desk reads and mutations", async () => {
    const betaReviewer = await loginAs("beta.reviewer@maple.example");

    const betaQueue = await request(app)
      .get("/api/changes?status=all&organisationId=org-alpha")
      .set("Cookie", [`${SESSION_COOKIE_NAME}=${betaReviewer.sessionToken}`]);
    expect(betaQueue.status).toBe(200);
    expect(betaQueue.body.data.changes).toHaveLength(0);

    const betaDetail = await request(app)
      .get("/api/changes/chg-cedar-facade")
      .set("Cookie", [`${SESSION_COOKIE_NAME}=${betaReviewer.sessionToken}`]);
    expect(betaDetail.status).toBe(404);

    const betaDecide = await request(app)
      .post("/api/changes/chg-cedar-facade/decision")
      .set("Cookie", authCookies(betaReviewer.sessionToken, betaReviewer.csrfToken))
      .set("X-CSRF-Token", betaReviewer.csrfToken)
      .send({
        decision: "approved",
        comment: "Cross-tenant attack",
        organisationId: "org-alpha",
      });
    expect(betaDecide.status).toBe(404);

    const betaHistory = await request(app)
      .get("/api/review-desk/history")
      .set("Cookie", [`${SESSION_COOKIE_NAME}=${betaReviewer.sessionToken}`]);
    expect(betaHistory.status).toBe(200);
    expect(betaHistory.body.data.history).toHaveLength(0);
  });
});
