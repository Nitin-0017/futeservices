import { Router } from "express";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import * as authController from "../controllers/auth.controller.js";
import * as comparisonController from "../controllers/comparison.controller.js";
import * as documentController from "../controllers/document.controller.js";
import * as workspaceController from "../controllers/workspace.controller.js";
import { authenticate, requireRole, verifyCsrf } from "../middleware/auth.js";
import {
  aiRateLimiter,
  authRateLimiter,
  uploadRateLimiter,
} from "../middleware/rateLimit.js";
import { handleSingleFileUpload } from "../middleware/upload.js";
import { validate } from "../middleware/validate.js";
import {
  idParamSchema,
  listChangesQuerySchema,
  loginBodySchema,
  reviewDecisionBodySchema,
} from "../schemas/api.schemas.js";
import { sendSuccess } from "../utils/response.js";

export const apiRouter = Router();

// Liveness probe (public, confirms process is responsive without hitting DB)
apiRouter.get("/health/live", (_req, res) => {
  return sendSuccess(res, {
    status: "ok",
    uptimeSeconds: Math.round(process.uptime()),
  });
});

// Readiness / health check (public, minimal non-sensitive status)
apiRouter.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return sendSuccess(res, {
      status: "ok",
      database: "connected",
      storageDriver: env.STORAGE_DRIVER,
      uptimeSeconds: Math.round(process.uptime()),
    });
  } catch {
    return res.status(503).json({
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Database connectivity check failed.",
      },
    });
  }
});

// Authentication routes
apiRouter.post(
  "/auth/login",
  authRateLimiter,
  validate({ body: loginBodySchema }),
  authController.login,
);
apiRouter.get("/auth/me", authenticate, authController.me);
apiRouter.post("/auth/logout", authenticate, verifyCsrf, authController.logout);

// Organisation & Workspace
apiRouter.get("/organisation/me", authenticate, workspaceController.organisationMe);
apiRouter.get("/workspace/overview", authenticate, workspaceController.workspaceOverview);

// Projects (strictly tenant-scoped inside services)
apiRouter.get("/projects", authenticate, workspaceController.getProjects);
apiRouter.get(
  "/projects/:projectId",
  authenticate,
  validate({ params: idParamSchema("projectId") }),
  workspaceController.getProject,
);
apiRouter.get(
  "/projects/:projectId/documents",
  authenticate,
  validate({ params: idParamSchema("projectId") }),
  workspaceController.getProjectDocuments,
);
apiRouter.post(
  "/projects/:projectId/documents",
  authenticate,
  verifyCsrf,
  requireRole("designer"),
  uploadRateLimiter,
  validate({ params: idParamSchema("projectId") }),
  handleSingleFileUpload,
  documentController.createDocument,
);

// Documents & Versions
apiRouter.get(
  "/documents/:documentId",
  authenticate,
  validate({ params: idParamSchema("documentId") }),
  workspaceController.getDocument,
);
apiRouter.get(
  "/documents/:documentId/versions",
  authenticate,
  validate({ params: idParamSchema("documentId") }),
  workspaceController.getDocumentVersions,
);
apiRouter.post(
  "/documents/:documentId/versions",
  authenticate,
  verifyCsrf,
  requireRole("designer"),
  uploadRateLimiter,
  validate({ params: idParamSchema("documentId") }),
  handleSingleFileUpload,
  documentController.createDocumentVersion,
);
apiRouter.get(
  "/documents/:documentId/versions/:versionId",
  authenticate,
  validate({
    params: idParamSchema("documentId").merge(idParamSchema("versionId")),
  }),
  documentController.getDocumentVersion,
);
apiRouter.get(
  "/documents/:documentId/versions/:versionId/download",
  authenticate,
  validate({
    params: idParamSchema("documentId").merge(idParamSchema("versionId")),
  }),
  documentController.downloadDocumentVersion,
);

// AI Document Comparison (strictly tenant-scoped; Designer triggers/retries)
apiRouter.post(
  "/documents/:documentId/versions/:versionId/compare",
  authenticate,
  verifyCsrf,
  requireRole("designer"),
  aiRateLimiter,
  validate({
    params: idParamSchema("documentId").merge(idParamSchema("versionId")),
  }),
  comparisonController.compareVersion,
);
apiRouter.post(
  "/documents/:documentId/versions/:versionId/retry-comparison",
  authenticate,
  verifyCsrf,
  requireRole("designer"),
  aiRateLimiter,
  validate({
    params: idParamSchema("documentId").merge(idParamSchema("versionId")),
  }),
  comparisonController.retryVersionComparison,
);
apiRouter.get(
  "/documents/:documentId/versions/:versionId/comparison",
  authenticate,
  validate({
    params: idParamSchema("documentId").merge(idParamSchema("versionId")),
  }),
  comparisonController.comparisonStatus,
);
apiRouter.get(
  "/documents/:documentId/versions/:versionId/changes",
  authenticate,
  validate({
    params: idParamSchema("documentId").merge(idParamSchema("versionId")),
  }),
  comparisonController.versionChanges,
);

// Notifications
apiRouter.patch(
  "/notifications/:notificationId/read",
  authenticate,
  verifyCsrf,
  validate({ params: idParamSchema("notificationId") }),
  workspaceController.readNotification,
);
apiRouter.post(
  "/notifications/read-all",
  authenticate,
  verifyCsrf,
  workspaceController.readAllNotifications,
);

// Review Desk & Changes (tenant-scoped; Marketing/Sales strictly approved-only)
apiRouter.get(
  "/changes",
  authenticate,
  validate({ query: listChangesQuerySchema }),
  workspaceController.getChanges,
);
apiRouter.get(
  "/changes/:changeId",
  authenticate,
  validate({ params: idParamSchema("changeId") }),
  workspaceController.getChange,
);
apiRouter.get(
  "/review-desk/history",
  authenticate,
  requireRole("reviewer", "designer"),
  workspaceController.getReviewHistory,
);
apiRouter.post(
  "/changes/:changeId/decision",
  authenticate,
  verifyCsrf,
  requireRole("reviewer"),
  validate({
    params: idParamSchema("changeId"),
    body: reviewDecisionBodySchema,
  }),
  workspaceController.decideChange,
);
