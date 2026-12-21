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
import bcrypt from "bcryptjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const testDbUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://nitinkumar@127.0.0.1:5432/project_change_desk_test?schema=public";

const TEST_JWT_SECRET = crypto.randomBytes(48).toString("base64url");
const TEST_PASSWORD = `DocTestPass!${crypto.randomBytes(6).toString("hex")}`;
const tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), "pcd-doc-test-"));

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = testDbUrl;
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.JWT_ISSUER = "project-change-desk-api-test";
process.env.JWT_AUDIENCE = "project-change-desk-web-test";
process.env.LOCAL_UPLOAD_DIR = tempStorageDir;
process.env.MAX_UPLOAD_SIZE_MB = "1"; // 1 MB limit for oversized upload test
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

/**
 * Generates a valid single-page PDF buffer containing real extractable text,
 * or a blank PDF page (no extractable text) when text is omitted.
 */
function buildMinimalPdf(text?: string): Buffer {
  const escaped = text
    ? text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)")
    : "";
  const streamBody = text
    ? `BT /F1 12 Tf 72 720 Td (${escaped}) Tj ET`
    : "q 1 0 0 1 0 0 cm Q";

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    text
      ? "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n"
      : "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>\nendobj\n",
  ];

  if (text) {
    objects.push(
      "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    );
    objects.push(
      `5 0 obj\n<< /Length ${Buffer.byteLength(streamBody, "ascii")} >>\nstream\n${streamBody}\nendstream\nendobj\n`,
    );
  } else {
    objects.push(
      `4 0 obj\n<< /Length ${Buffer.byteLength(streamBody, "ascii")} >>\nstream\n${streamBody}\nendstream\nendobj\n`,
    );
  }

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "ascii"));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, "ascii");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "ascii");
}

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

describe("Project Change Desk API — Phase 3 Document Upload & Version Management", () => {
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

    // Add a Beta Designer specifically to verify cross-tenant Designer upload blocking
    const betaDesignerHash = await bcrypt.hash(TEST_PASSWORD, 10);
    await testPrisma.user.create({
      data: {
        id: "usr-beta-designer",
        name: "Sam Patel",
        email: "beta.designer@maple.example",
        passwordHash: betaDesignerHash,
        title: "Architect",
        initials: "SP",
      },
    });
    await testPrisma.membership.create({
      data: {
        id: "mem-beta-designer",
        userId: "usr-beta-designer",
        organisationId: "org-beta",
        role: "designer",
        department: "Design",
      },
    });
  });

  afterAll(async () => {
    setDocumentStorageForTests(null);
    await testPrisma.$disconnect();
    await disconnectPrisma();
    await fs.rm(tempStorageDir, { recursive: true, force: true });
  });

  describe("Upload Validation & Text Extraction", () => {
    it("uploads a valid UTF-8 TXT document as v1.0, hides storageKey, and supports download", async () => {
      const auth = await loginAs("alpha.designer@cedar.example");
      const content = Buffer.from(
        "Cedar Heights Addendum\nFacade finish: Terracotta matte tile\n",
        "utf-8",
      );
      const expectedSha = crypto.createHash("sha256").update(content).digest("hex");

      const res = await request(app)
        .post("/api/projects/prj-cedar-heights/documents")
        .set("Cookie", authCookies(auth.sessionToken, auth.csrfToken))
        .set("X-CSRF-Token", auth.csrfToken)
        .field("title", "Facade Material Addendum")
        .field("category", "DESIGN_ADDENDUM")
        .field("note", "Initial material schedule")
        .attach("file", content, "../../unsafe/facade_addendum.txt");

      expect(res.status).toBe(201);
      const { document, version } = res.body.data;
      expect(document.title).toBe("Facade Material Addendum");
      expect(version.versionNumber).toBe("v1.0");
      expect(version.versionIndex).toBe(1);
      expect(version.fileType).toBe("txt");
      expect(version.fileName).toBe("facade_addendum.txt");
      expect(version.checksumSha256).toBe(expectedSha);
      expect(version.hasStoredFile).toBe(true);
      expect(version.storageKey).toBeUndefined();
      expect(version.fullText).toContain("Terracotta matte tile");

      // Download original bytes and verify exact match + security headers
      const dl = await request(app)
        .get(`/api/documents/${document.id}/versions/${version.id}/download`)
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${auth.sessionToken}`]);
      expect(dl.status).toBe(200);
      expect(dl.headers["x-content-type-options"]).toBe("nosniff");
      expect(dl.headers["content-disposition"]).toContain("facade_addendum.txt");
      expect(dl.text).toBe(content.toString("utf-8"));
    });

    it("uploads a valid text-based PDF document and extracts readable text", async () => {
      const auth = await loginAs("alpha.designer@cedar.example");
      const pdfBytes = buildMinimalPdf("Cedar Heights clubhouse revised to 1350 sqm");

      const res = await request(app)
        .post("/api/projects/prj-cedar-heights/documents")
        .set("Cookie", authCookies(auth.sessionToken, auth.csrfToken))
        .set("X-CSRF-Token", auth.csrfToken)
        .field("title", "Clubhouse Area Specification")
        .field("category", "LAUNCH_SPECIFICATION")
        .attach("file", pdfBytes, {
          filename: "clubhouse_spec.pdf",
          contentType: "application/pdf",
        });

      expect(res.status).toBe(201);
      expect(res.body.data.version.fileType).toBe("pdf");
      expect(res.body.data.version.mimeType).toBe("application/pdf");
      expect(res.body.data.version.fullText).toContain("1350 sqm");
      expect(res.body.data.version.hasStoredFile).toBe(true);
    });

    it("rejects unsupported extension, spoofed content, empty file, and oversized file", async () => {
      const auth = await loginAs("alpha.designer@cedar.example");

      // Invalid extension
      const badExt = await request(app)
        .post("/api/projects/prj-cedar-heights/documents")
        .set("Cookie", authCookies(auth.sessionToken, auth.csrfToken))
        .set("X-CSRF-Token", auth.csrfToken)
        .field("title", "Unsupported File")
        .attach("file", Buffer.from("hello"), "notes.docx");
      expect(badExt.status).toBe(400);

      // PDF bytes disguised as .txt
      const spoofedTxt = await request(app)
        .post("/api/projects/prj-cedar-heights/documents")
        .set("Cookie", authCookies(auth.sessionToken, auth.csrfToken))
        .set("X-CSRF-Token", auth.csrfToken)
        .field("title", "Spoofed TXT")
        .attach("file", buildMinimalPdf("secret"), "fake.txt");
      expect(spoofedTxt.status).toBe(400);

      // Plain text disguised as .pdf
      const spoofedPdf = await request(app)
        .post("/api/projects/prj-cedar-heights/documents")
        .set("Cookie", authCookies(auth.sessionToken, auth.csrfToken))
        .set("X-CSRF-Token", auth.csrfToken)
        .field("title", "Spoofed PDF")
        .attach("file", Buffer.from("not actually a pdf"), "fake.pdf");
      expect(spoofedPdf.status).toBe(400);

      // Empty file
      const emptyFile = await request(app)
        .post("/api/projects/prj-cedar-heights/documents")
        .set("Cookie", authCookies(auth.sessionToken, auth.csrfToken))
        .set("X-CSRF-Token", auth.csrfToken)
        .field("title", "Empty Brief")
        .attach("file", Buffer.alloc(0), "empty.txt");
      expect(emptyFile.status).toBe(400);

      // Oversized file (> 1 MB test limit)
      const huge = Buffer.alloc(1024 * 1024 + 128, "a");
      const oversized = await request(app)
        .post("/api/projects/prj-cedar-heights/documents")
        .set("Cookie", authCookies(auth.sessionToken, auth.csrfToken))
        .set("X-CSRF-Token", auth.csrfToken)
        .field("title", "Huge Brief")
        .attach("file", huge, "huge.txt");
      expect(oversized.status).toBe(413);
    });

    it("handles corrupted PDFs and PDFs without extractable text safely", async () => {
      const auth = await loginAs("alpha.designer@cedar.example");

      const corruptedPdf = await request(app)
        .post("/api/projects/prj-cedar-heights/documents")
        .set("Cookie", authCookies(auth.sessionToken, auth.csrfToken))
        .set("X-CSRF-Token", auth.csrfToken)
        .field("title", "Corrupted PDF")
        .attach("file", Buffer.from("%PDF-1.4\ngarbage-corrupted-body"), "broken.pdf");
      expect(corruptedPdf.status).toBe(400);

      const blankPdf = await request(app)
        .post("/api/projects/prj-cedar-heights/documents")
        .set("Cookie", authCookies(auth.sessionToken, auth.csrfToken))
        .set("X-CSRF-Token", auth.csrfToken)
        .field("title", "Blank Scanned PDF")
        .attach("file", buildMinimalPdf(), "scanned.pdf");
      expect(blankPdf.status).toBe(422);
      expect(blankPdf.body.error.code).toBe("PDF_NO_EXTRACTABLE_TEXT");
    });
  });

  describe("Immutable Version Management & Concurrency Safety", () => {
    it("creates sequential versions without overwriting previous files and handles concurrent uploads", async () => {
      const auth = await loginAs("alpha.designer@cedar.example");
      const v1Text = "Baseline version 1 brief content.";
      const v2Text = "Revised version 2 brief content.";

      const createRes = await request(app)
        .post("/api/projects/prj-cedar-heights/documents")
        .set("Cookie", authCookies(auth.sessionToken, auth.csrfToken))
        .set("X-CSRF-Token", auth.csrfToken)
        .field("title", "Versioned Brief Test")
        .attach("file", Buffer.from(v1Text), "brief_v1.txt");
      expect(createRes.status).toBe(201);
      const docId = createRes.body.data.document.id as string;
      const v1Id = createRes.body.data.version.id as string;

      // Upload Version 2
      const v2Res = await request(app)
        .post(`/api/documents/${docId}/versions`)
        .set("Cookie", authCookies(auth.sessionToken, auth.csrfToken))
        .set("X-CSRF-Token", auth.csrfToken)
        .field("note", "Second revision")
        .attach("file", Buffer.from(v2Text), "brief_v2.txt");
      expect(v2Res.status).toBe(201);
      expect(v2Res.body.data.version.versionNumber).toBe("v2.0");

      // Original Version 1 bytes remain completely intact
      const v1Download = await request(app)
        .get(`/api/documents/${docId}/versions/${v1Id}/download`)
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${auth.sessionToken}`]);
      expect(v1Download.status).toBe(200);
      expect(v1Download.text).toBe(v1Text);

      // Two concurrent revision uploads produce unique v3.0 and v4.0
      const [c1, c2] = await Promise.all([
        request(app)
          .post(`/api/documents/${docId}/versions`)
          .set("Cookie", authCookies(auth.sessionToken, auth.csrfToken))
          .set("X-CSRF-Token", auth.csrfToken)
          .attach("file", Buffer.from("Concurrent revision A"), "brief_a.txt"),
        request(app)
          .post(`/api/documents/${docId}/versions`)
          .set("Cookie", authCookies(auth.sessionToken, auth.csrfToken))
          .set("X-CSRF-Token", auth.csrfToken)
          .attach("file", Buffer.from("Concurrent revision B"), "brief_b.txt"),
      ]);

      expect(c1.status).toBe(201);
      expect(c2.status).toBe(201);
      const versionNums = [
        c1.body.data.version.versionNumber,
        c2.body.data.version.versionNumber,
      ].sort();
      expect(versionNums).toEqual(["v3.0", "v4.0"]);
    });

    it("does not leave incomplete document records when an upload fails validation", async () => {
      const auth = await loginAs("alpha.designer@cedar.example");
      const beforeCount = await testPrisma.documentVersion.count({
        where: { documentId: "doc-cedar-brief" },
      });

      const failed = await request(app)
        .post("/api/documents/doc-cedar-brief/versions")
        .set("Cookie", authCookies(auth.sessionToken, auth.csrfToken))
        .set("X-CSRF-Token", auth.csrfToken)
        .attach("file", Buffer.alloc(0), "empty.txt");
      expect(failed.status).toBe(400);

      const afterCount = await testPrisma.documentVersion.count({
        where: { documentId: "doc-cedar-brief" },
      });
      expect(afterCount).toBe(beforeCount);
    });
  });

  describe("Multi-Tenant Isolation & Role Permissions", () => {
    it("blocks Beta Designer and Beta Reviewer from uploading, viewing, or downloading Alpha files", async () => {
      const betaDesigner = await loginAs("beta.designer@maple.example");
      const betaReviewer = await loginAs("beta.reviewer@maple.example");

      // Beta Designer trying to upload into Alpha project -> 404
      const uploadAlpha = await request(app)
        .post("/api/projects/prj-cedar-heights/documents")
        .set("Cookie", authCookies(betaDesigner.sessionToken, betaDesigner.csrfToken))
        .set("X-CSRF-Token", betaDesigner.csrfToken)
        .field("title", "Cross-tenant upload")
        .attach("file", Buffer.from("unauthorized"), "evil.txt");
      expect(uploadAlpha.status).toBe(404);

      // Beta Designer trying to append version to Alpha document -> 404
      const versionAlpha = await request(app)
        .post("/api/documents/doc-cedar-brief/versions")
        .set("Cookie", authCookies(betaDesigner.sessionToken, betaDesigner.csrfToken))
        .set("X-CSRF-Token", betaDesigner.csrfToken)
        .attach("file", Buffer.from("unauthorized"), "evil_v3.txt");
      expect(versionAlpha.status).toBe(404);

      // Beta Reviewer cannot read version detail or download Alpha file -> 404
      const detailAlpha = await request(app)
        .get("/api/documents/doc-cedar-brief/versions/ver-cedar-v1")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${betaReviewer.sessionToken}`]);
      expect(detailAlpha.status).toBe(404);

      const dlAlpha = await request(app)
        .get("/api/documents/doc-cedar-brief/versions/ver-cedar-v1/download")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${betaReviewer.sessionToken}`]);
      expect(dlAlpha.status).toBe(404);
    });

    it("enforces Designer-only upload RBAC and blocks unauthenticated access", async () => {
      // Unauthenticated upload and download -> 401
      const unauthUpload = await request(app)
        .post("/api/projects/prj-cedar-heights/documents")
        .field("title", "No Auth")
        .attach("file", Buffer.from("hello"), "brief.txt");
      expect(unauthUpload.status).toBe(401);

      const unauthDl = await request(app).get(
        "/api/documents/doc-cedar-brief/versions/ver-cedar-v1/download",
      );
      expect(unauthDl.status).toBe(401);

      // Reviewer and Marketing cannot upload -> 403
      for (const email of [
        "alpha.reviewer@cedar.example",
        "alpha.marketing@cedar.example",
      ]) {
        const auth = await loginAs(email);
        const res = await request(app)
          .post("/api/projects/prj-cedar-heights/documents")
          .set("Cookie", authCookies(auth.sessionToken, auth.csrfToken))
          .set("X-CSRF-Token", auth.csrfToken)
          .field("title", "Forbidden Upload")
          .attach("file", Buffer.from("not allowed"), "brief.txt");
        expect(res.status).toBe(403);
      }
    });
  });
});
