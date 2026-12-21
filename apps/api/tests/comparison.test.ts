import crypto from "crypto";
import { execSync } from "child_process";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import Groq from "groq-sdk";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const testDbUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://nitinkumar@127.0.0.1:5432/project_change_desk_test?schema=public";

const TEST_JWT_SECRET = crypto.randomBytes(48).toString("base64url");
const TEST_PASSWORD = `CompTest!${crypto.randomBytes(6).toString("hex")}`;
const tempStorageDir = await fs.mkdtemp(path.join(os.tmpdir(), "pcd-cmp-test-"));

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = testDbUrl;
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.JWT_ISSUER = "project-change-desk-api-test";
process.env.JWT_AUDIENCE = "project-change-desk-web-test";
process.env.LOCAL_UPLOAD_DIR = tempStorageDir;
process.env.GROQ_API_KEY = "";
process.env.GROQ_MAX_RETRIES = "1";
process.env.LOG_LEVEL = "error";

const { createApp } = await import("../src/app.js");
const { disconnectPrisma } = await import("../src/config/prisma.js");
const { seedDatabase } = await import("../prisma/seed.js");
const { SESSION_COOKIE_NAME, CSRF_COOKIE_NAME } = await import(
  "../src/utils/jwt.js"
);
const { LocalFileStorage } = await import("../src/storage/local.storage.js");
const { setDocumentStorageForTests } = await import("../src/storage/index.js");
const {
  GroqComparisonProvider,
  setComparisonProviderForTests,
} = await import("../src/ai/comparison.provider.js");
const { AppError } = await import("../src/utils/errors.js");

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

function makeFakeGroqClient(
  createImpl: () => Promise<unknown>,
): () => Groq {
  return () =>
    ({
      chat: {
        completions: {
          create: vi.fn(createImpl),
        },
      },
    }) as unknown as Groq;
}

describe("Project Change Desk API — Phase 4 AI Comparison & Change Detection", () => {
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

    const betaDesignerHash = await bcrypt.hash(TEST_PASSWORD, 10);
    await testPrisma.user.create({
      data: {
        id: "usr-beta-designer-cmp",
        name: "Sam Patel",
        email: "beta.designer.cmp@maple.example",
        passwordHash: betaDesignerHash,
        title: "Architect",
        initials: "SP",
      },
    });
    await testPrisma.membership.create({
      data: {
        id: "mem-beta-designer-cmp",
        userId: "usr-beta-designer-cmp",
        organisationId: "org-beta",
        role: "designer",
        department: "Design",
      },
    });
  });

  beforeEach(() => {
    setComparisonProviderForTests(null);
  });

  afterAll(async () => {
    setComparisonProviderForTests(null);
    setDocumentStorageForTests(null);
    await testPrisma.$disconnect();
    await disconnectPrisma();
    await fs.rm(tempStorageDir, { recursive: true, force: true });
  });

  describe("Groq Provider Validation & Error Handling (Mocked)", () => {
    const sampleInput = {
      documentTitle: "Sample Brief",
      fromVersionNumber: "v1.0",
      toVersionNumber: "v2.0",
      previousText: "Possession: December 2027",
      revisedText: "Possession: March 2028",
    };

    it("fails gracefully when GROQ_API_KEY is missing", async () => {
      const provider = new GroqComparisonProvider();
      await expect(provider.compare(sampleInput)).rejects.toMatchObject({
        statusCode: 503,
        code: "AI_NOT_CONFIGURED",
      });
    });

    it("parses valid structured JSON and deduplicates repeated entries", async () => {
      const duplicateItem = {
        changeType: "modified",
        category: "Schedule",
        section: "Sec 1.1",
        attribute: "Possession date",
        oldValue: "December 2027",
        newValue: "March 2028",
        oldEvidence: "Possession: December 2027",
        newEvidence: "Possession: March 2028",
        description: "Possession date moved three months later.",
        affectedDepartments: ["Marketing", "Sales"],
        confidence: 0.96,
        uncertainty: null,
        impactType: "direct",
        impacts: [
          {
            department: "Marketing",
            impactDescription: "Campaign timelines need updating.",
            suggestedAction: "Hold date-specific print assets.",
            impactType: "inferred",
            confidence: 0.85,
          },
        ],
      };

      const provider = new GroqComparisonProvider(
        makeFakeGroqClient(async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  changes: [duplicateItem, duplicateItem],
                }),
              },
            },
          ],
        })),
      );

      const res = await provider.compare(sampleInput);
      expect(res.changes).toHaveLength(1);
      expect(res.changes[0].confidence).toBe(0.96);
    });

    it("rejects invalid JSON, missing required fields, bad confidence, and unsupported departments", async () => {
      const badPayloads = [
        "not-valid-json{{{",
        JSON.stringify({ changes: [{ changeType: "modified" }] }),
        JSON.stringify({
          changes: [
            {
              changeType: "modified",
              category: "Schedule",
              section: "Sec 1",
              oldValue: "a",
              newValue: "b",
              oldEvidence: "a",
              newEvidence: "b",
              description: "desc",
              confidence: 1.5, // invalid > 1
              impactType: "direct",
            },
          ],
        }),
        JSON.stringify({
          changes: [
            {
              changeType: "modified",
              category: "Schedule",
              section: "Sec 1",
              oldValue: "a",
              newValue: "b",
              oldEvidence: "a",
              newEvidence: "b",
              description: "desc",
              confidence: 0.8,
              affectedDepartments: ["Legal"], // unsupported department
              impactType: "direct",
            },
          ],
        }),
      ];

      for (const content of badPayloads) {
        const provider = new GroqComparisonProvider(
          makeFakeGroqClient(async () => ({
            choices: [{ message: { content } }],
          })),
        );
        await expect(provider.compare(sampleInput)).rejects.toMatchObject({
          statusCode: 502,
          code: "AI_INVALID_RESPONSE",
        });
      }
    });

    it("maps invalid credentials, timeout, rate-limit, and provider errors cleanly", async () => {
      const authProvider = new GroqComparisonProvider(
        makeFakeGroqClient(async () => {
          throw new Groq.AuthenticationError(
            401,
            { error: { message: "Invalid API key" } },
            "Invalid API key",
            new Headers(),
          );
        }),
      );
      await expect(authProvider.compare(sampleInput)).rejects.toMatchObject({
        statusCode: 503,
        code: "AI_NOT_CONFIGURED",
      });

      const timeoutProvider = new GroqComparisonProvider(
        makeFakeGroqClient(async () => {
          throw new Groq.APIConnectionTimeoutError({ message: "timed out" });
        }),
      );
      await expect(timeoutProvider.compare(sampleInput)).rejects.toMatchObject({
        statusCode: 504,
        code: "AI_TIMEOUT",
      });

      const rateLimitProvider = new GroqComparisonProvider(
        makeFakeGroqClient(async () => {
          throw new Groq.RateLimitError(
            429,
            { error: { message: "Rate limit exceeded" } },
            "Rate limit exceeded",
            new Headers(),
          );
        }),
      );
      await expect(rateLimitProvider.compare(sampleInput)).rejects.toMatchObject({
        statusCode: 429,
        code: "AI_RATE_LIMITED",
      });

      const serverErrorProvider = new GroqComparisonProvider(
        makeFakeGroqClient(async () => {
          throw new Groq.InternalServerError(
            500,
            { error: { message: "Upstream error" } },
            "Upstream error",
            new Headers(),
          );
        }),
      );
      await expect(serverErrorProvider.compare(sampleInput)).rejects.toMatchObject({
        statusCode: 502,
        code: "AI_PROVIDER_ERROR",
      });
    });
  });

  describe("End-to-End Comparison Workflow (V1/V2/V3, Retry & Isolation)", () => {
    it("refuses comparison on V1 baseline, compares V2->V1 and V3->V2, and keeps changes pending", async () => {
      const capturedInputs: Array<{
        fromVersionNumber: string;
        toVersionNumber: string;
        previousText: string;
        revisedText: string;
      }> = [];

      setComparisonProviderForTests({
        compare: async (input) => {
          capturedInputs.push(input);
          if (input.toVersionNumber === "v2.0") {
            return {
              summary: "Possession shifted and pool removed; balcony added.",
              changes: [
                {
                  changeType: "modified",
                  category: "Schedule",
                  section: "Sec 1",
                  attribute: "Possession",
                  oldValue: "December 2027",
                  newValue: "March 2028",
                  oldEvidence: "Possession: December 2027",
                  newEvidence: "Possession: March 2028",
                  description: "Expected possession moved from December 2027 to March 2028.",
                  affectedDepartments: ["Marketing", "Sales"],
                  confidence: 0.95,
                  uncertainty: null,
                  impactType: "direct",
                  impacts: [
                    {
                      department: "Marketing",
                      impactDescription: "Campaign launch timelines may require update.",
                      suggestedAction: "Review upcoming campaign calendar.",
                      impactType: "inferred",
                      confidence: 0.85,
                    },
                    {
                      department: "Sales",
                      impactDescription: "Buyer possession expectations updated.",
                      suggestedAction: "Update buyer FAQ sheets after approval.",
                      impactType: "direct",
                      confidence: 0.92,
                    },
                  ],
                },
                {
                  changeType: "removed",
                  category: "Amenities",
                  section: "Sec 2",
                  attribute: "Swimming pool",
                  oldValue: "Swimming pool included",
                  newValue: "",
                  oldEvidence: "Amenities: Swimming pool included",
                  newEvidence: "",
                  description: "Swimming pool removed from amenities list.",
                  affectedDepartments: ["Marketing"],
                  confidence: 0.72,
                  uncertainty: "Not explicitly stated whether removed permanently or relocated.",
                  impactType: "direct",
                  impacts: [],
                },
                {
                  changeType: "added",
                  category: "Unit Features",
                  section: "Sec 3",
                  attribute: "Private balcony",
                  oldValue: "",
                  newValue: "Private balcony in 3 BHK units",
                  oldEvidence: "",
                  newEvidence: "Feature: Private balcony in 3 BHK units",
                  description: "Added private balcony specification for 3 BHK units.",
                  affectedDepartments: ["Sales"],
                  confidence: 0.9,
                  uncertainty: null,
                  impactType: "direct",
                  impacts: [],
                },
                {
                  changeType: "unchanged",
                  category: "Configuration",
                  section: "Sec 4",
                  attribute: "Apartment mix",
                  oldValue: "2 BHK and 3 BHK",
                  newValue: "2 BHK and 3 BHK",
                  oldEvidence: "Mix: 2 BHK and 3 BHK",
                  newEvidence: "Mix: 2 BHK and 3 BHK",
                  description: "Apartment mix remained unchanged.",
                  affectedDepartments: [],
                  confidence: 0.99,
                  uncertainty: null,
                  impactType: "direct",
                  impacts: [],
                },
              ],
            };
          }

          // V3 vs V2 comparison
          return {
            summary: "Possession further refined.",
            changes: [
              {
                changeType: "modified",
                category: "Schedule",
                section: "Sec 1",
                attribute: "Possession",
                oldValue: "March 2028",
                newValue: "April 2028",
                oldEvidence: "Possession: March 2028",
                newEvidence: "Possession: April 2028",
                description: "Possession shifted one month from March 2028 to April 2028.",
                affectedDepartments: ["Sales"],
                confidence: 0.93,
                uncertainty: null,
                impactType: "direct",
                impacts: [],
              },
            ],
          };
        },
      });

      const designer = await loginAs("alpha.designer@cedar.example");

      // Upload V1
      const v1Res = await request(app)
        .post("/api/projects/prj-cedar-heights/documents")
        .set("Cookie", authCookies(designer.sessionToken, designer.csrfToken))
        .set("X-CSRF-Token", designer.csrfToken)
        .field("title", "AI Comparison Brief")
        .attach(
          "file",
          Buffer.from(
            "Possession: December 2027\nAmenities: Swimming pool included\nMix: 2 BHK and 3 BHK",
          ),
          "ai_brief_v1.txt",
        );
      expect(v1Res.status).toBe(201);
      const docId = v1Res.body.data.document.id as string;
      const v1Id = v1Res.body.data.version.id as string;

      // V1 cannot be compared
      const compareV1 = await request(app)
        .post(`/api/documents/${docId}/versions/${v1Id}/compare`)
        .set("Cookie", authCookies(designer.sessionToken, designer.csrfToken))
        .set("X-CSRF-Token", designer.csrfToken);
      expect(compareV1.status).toBe(400);

      // Upload V2
      const v2Res = await request(app)
        .post(`/api/documents/${docId}/versions`)
        .set("Cookie", authCookies(designer.sessionToken, designer.csrfToken))
        .set("X-CSRF-Token", designer.csrfToken)
        .attach(
          "file",
          Buffer.from(
            "Possession: March 2028\nFeature: Private balcony in 3 BHK units\nMix: 2 BHK and 3 BHK",
          ),
          "ai_brief_v2.txt",
        );
      expect(v2Res.status).toBe(201);
      const v2Id = v2Res.body.data.version.id as string;

      // Compare V2 against V1
      const compareV2 = await request(app)
        .post(`/api/documents/${docId}/versions/${v2Id}/compare`)
        .set("Cookie", authCookies(designer.sessionToken, designer.csrfToken))
        .set("X-CSRF-Token", designer.csrfToken);
      expect(compareV2.status).toBe(200);
      expect(compareV2.body.data.comparedFromVersionNumber).toBe("v1.0");
      expect(compareV2.body.data.version.status).toBe("compared");
      expect(compareV2.body.data.changes).toHaveLength(4);

      // Never auto-approved; storageKey never leaked
      const nonUnchanged = compareV2.body.data.changes.filter(
        (c: { changeType: string }) => c.changeType !== "unchanged",
      );
      expect(nonUnchanged.every((c: { status: string }) => c.status === "pending")).toBe(
        true,
      );
      expect(compareV2.body.data.version.storageKey).toBeUndefined();

      // Verify direct vs inferred impacts persisted
      const possessionChange = compareV2.body.data.changes.find(
        (c: { attribute: string }) => c.attribute === "Possession",
      );
      const marketingImpact = possessionChange.impacts.find(
        (i: { department: string }) => i.department === "Marketing",
      );
      const salesImpact = possessionChange.impacts.find(
        (i: { department: string }) => i.department === "Sales",
      );
      expect(marketingImpact.isInferred).toBe(true);
      expect(salesImpact.isInferred).toBe(false);

      // Duplicate comparison rejected with 409
      const dup = await request(app)
        .post(`/api/documents/${docId}/versions/${v2Id}/compare`)
        .set("Cookie", authCookies(designer.sessionToken, designer.csrfToken))
        .set("X-CSRF-Token", designer.csrfToken);
      expect(dup.status).toBe(409);

      // Marketing MUST NOT see pending AI changes
      const marketing = await loginAs("alpha.marketing@cedar.example");
      const marketingChanges = await request(app)
        .get(`/api/documents/${docId}/versions/${v2Id}/changes`)
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${marketing.sessionToken}`]);
      expect(marketingChanges.status).toBe(200);
      expect(marketingChanges.body.data.changes).toHaveLength(0);

      // Upload V3 and confirm it compares against V2 (not V1!)
      const v3Res = await request(app)
        .post(`/api/documents/${docId}/versions`)
        .set("Cookie", authCookies(designer.sessionToken, designer.csrfToken))
        .set("X-CSRF-Token", designer.csrfToken)
        .attach(
          "file",
          Buffer.from("Possession: April 2028\nMix: 2 BHK and 3 BHK"),
          "ai_brief_v3.txt",
        );
      const v3Id = v3Res.body.data.version.id as string;

      const compareV3 = await request(app)
        .post(`/api/documents/${docId}/versions/${v3Id}/compare`)
        .set("Cookie", authCookies(designer.sessionToken, designer.csrfToken))
        .set("X-CSRF-Token", designer.csrfToken);
      expect(compareV3.status).toBe(200);
      expect(compareV3.body.data.comparedFromVersionNumber).toBe("v2.0");
      expect(capturedInputs[1].fromVersionNumber).toBe("v2.0");
      expect(capturedInputs[1].previousText).toContain("March 2028");
    });

    it("preserves uploaded file on failure and retries without creating duplicate records", async () => {
      const designer = await loginAs("alpha.designer@cedar.example");
      const v1 = await request(app)
        .post("/api/projects/prj-cedar-heights/documents")
        .set("Cookie", authCookies(designer.sessionToken, designer.csrfToken))
        .set("X-CSRF-Token", designer.csrfToken)
        .field("title", "Retry Test Brief")
        .attach("file", Buffer.from("Facade: Limestone"), "retry_v1.txt");
      const docId = v1.body.data.document.id as string;

      const v2 = await request(app)
        .post(`/api/documents/${docId}/versions`)
        .set("Cookie", authCookies(designer.sessionToken, designer.csrfToken))
        .set("X-CSRF-Token", designer.csrfToken)
        .attach("file", Buffer.from("Facade: Terracotta"), "retry_v2.txt");
      const v2Id = v2.body.data.version.id as string;

      // First attempt fails with timeout
      setComparisonProviderForTests({
        compare: async () => {
          throw new AppError(
            504,
            "AI_TIMEOUT",
            "The AI comparison request timed out. Your uploaded document is preserved; please retry.",
          );
        },
      });

      const failedRes = await request(app)
        .post(`/api/documents/${docId}/versions/${v2Id}/compare`)
        .set("Cookie", authCookies(designer.sessionToken, designer.csrfToken))
        .set("X-CSRF-Token", designer.csrfToken);
      expect(failedRes.status).toBe(504);

      // Status is 'failed' and uploaded file is STILL downloadable
      const statusRes = await request(app)
        .get(`/api/documents/${docId}/versions/${v2Id}/comparison`)
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${designer.sessionToken}`]);
      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data.comparison.status).toBe("failed");

      const dlRes = await request(app)
        .get(`/api/documents/${docId}/versions/${v2Id}/download`)
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${designer.sessionToken}`]);
      expect(dlRes.status).toBe(200);
      expect(dlRes.text).toBe("Facade: Terracotta");

      // Retry succeeds with 1 change
      setComparisonProviderForTests({
        compare: async () => ({
          changes: [
            {
              changeType: "modified",
              category: "Facade",
              section: "Sec 1",
              attribute: "Facade",
              oldValue: "Limestone",
              newValue: "Terracotta",
              oldEvidence: "Facade: Limestone",
              newEvidence: "Facade: Terracotta",
              description: "Facade changed from Limestone to Terracotta.",
              affectedDepartments: ["Marketing"],
              confidence: 0.94,
              uncertainty: null,
              impactType: "direct",
              impacts: [],
            },
          ],
        }),
      });

      const retryRes = await request(app)
        .post(`/api/documents/${docId}/versions/${v2Id}/retry-comparison`)
        .set("Cookie", authCookies(designer.sessionToken, designer.csrfToken))
        .set("X-CSRF-Token", designer.csrfToken);
      expect(retryRes.status).toBe(200);
      expect(retryRes.body.data.version.status).toBe("compared");
      expect(retryRes.body.data.changes).toHaveLength(1);

      // DB contains strictly 1 change record (zero duplicates)
      const count = await testPrisma.detectedChange.count({
        where: { toVersionId: v2Id },
      });
      expect(count).toBe(1);
    });

    it("enforces authentication, Designer RBAC, and cross-tenant isolation", async () => {
      // Unauthenticated -> 401
      const unauth = await request(app).get(
        "/api/documents/doc-cedar-brief/versions/ver-cedar-v2/comparison",
      );
      expect(unauth.status).toBe(401);

      // Reviewer & Marketing cannot trigger comparison -> 403
      for (const email of [
        "alpha.reviewer@cedar.example",
        "alpha.marketing@cedar.example",
      ]) {
        const auth = await loginAs(email);
        const res = await request(app)
          .post("/api/documents/doc-cedar-brief/versions/ver-cedar-v2/compare")
          .set("Cookie", authCookies(auth.sessionToken, auth.csrfToken))
          .set("X-CSRF-Token", auth.csrfToken);
        expect(res.status).toBe(403);
      }

      // Beta Designer cannot compare, retry, or read Alpha comparison -> 404
      const betaDesigner = await loginAs("beta.designer.cmp@maple.example");
      const betaCompare = await request(app)
        .post("/api/documents/doc-cedar-brief/versions/ver-cedar-v2/compare")
        .set("Cookie", authCookies(betaDesigner.sessionToken, betaDesigner.csrfToken))
        .set("X-CSRF-Token", betaDesigner.csrfToken);
      expect(betaCompare.status).toBe(404);

      const betaRetry = await request(app)
        .post(
          "/api/documents/doc-cedar-brief/versions/ver-cedar-v2/retry-comparison",
        )
        .set("Cookie", authCookies(betaDesigner.sessionToken, betaDesigner.csrfToken))
        .set("X-CSRF-Token", betaDesigner.csrfToken);
      expect(betaRetry.status).toBe(404);

      const betaStatus = await request(app)
        .get("/api/documents/doc-cedar-brief/versions/ver-cedar-v2/comparison")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${betaDesigner.sessionToken}`]);
      expect(betaStatus.status).toBe(404);

      const betaChanges = await request(app)
        .get("/api/documents/doc-cedar-brief/versions/ver-cedar-v2/changes")
        .set("Cookie", [`${SESSION_COOKIE_NAME}=${betaDesigner.sessionToken}`]);
      expect(betaChanges.status).toBe(404);
    });
  });
});
