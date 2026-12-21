import { Router } from "express";
import { prisma } from "../config/prisma.js";
import * as authController from "../controllers/auth.controller.js";
import * as workspaceController from "../controllers/workspace.controller.js";
import { authenticate, requireRole, verifyCsrf } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  idParamSchema,
  loginBodySchema,
  reviewDecisionBodySchema,
} from "../schemas/api.schemas.js";
import { sendSuccess } from "../utils/response.js";

export const apiRouter = Router();

// Health check (public, minimal non-sensitive info)
apiRouter.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return sendSuccess(res, { status: "ok", database: "connected" });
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

// Review Decisions (strictly Reviewer-only + CSRF + tenant-scoped)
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
