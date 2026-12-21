import type { NextFunction, Request, Response } from "express";
import type { DecisionOutcome } from "@prisma/client";
import {
  getChangeDetailForRole,
  getDocumentById,
  getOrganisationDetails,
  getProjectById,
  getWorkspaceOverview,
  listChangesForRole,
  listDocumentVersions,
  listProjectDocuments,
  listProjects,
  listReviewHistory,
  markAllNotificationsRead,
  markNotificationRead,
  recordChangeDecision,
  type ListChangesFilters,
} from "../services/workspace.service.js";
import { sendSuccess } from "../utils/response.js";

export async function organisationMe(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await getOrganisationDetails(req.auth!);
    return sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function workspaceOverview(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await getWorkspaceOverview(req.auth!);
    return sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function getProjects(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const projects = await listProjects(req.auth!);
    return sendSuccess(res, { projects });
  } catch (err) {
    next(err);
  }
}

export async function getProject(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const project = await getProjectById(req.auth!, String(req.params.projectId));
    return sendSuccess(res, { project });
  } catch (err) {
    next(err);
  }
}

export async function getProjectDocuments(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const documents = await listProjectDocuments(
      req.auth!,
      String(req.params.projectId),
    );
    return sendSuccess(res, { documents });
  } catch (err) {
    next(err);
  }
}

export async function getDocument(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const document = await getDocumentById(
      req.auth!,
      String(req.params.documentId),
    );
    return sendSuccess(res, { document });
  } catch (err) {
    next(err);
  }
}

export async function getDocumentVersions(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const versions = await listDocumentVersions(
      req.auth!,
      String(req.params.documentId),
    );
    return sendSuccess(res, { versions });
  } catch (err) {
    next(err);
  }
}

export async function readNotification(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const notification = await markNotificationRead(
      req.auth!,
      String(req.params.notificationId),
    );
    return sendSuccess(res, { notification });
  } catch (err) {
    next(err);
  }
}

export async function readAllNotifications(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await markAllNotificationsRead(req.auth!);
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getChanges(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const filters: ListChangesFilters = {
      status: req.query.status as ListChangesFilters["status"],
      projectId: req.query.projectId as string | undefined,
      department: req.query.department as ListChangesFilters["department"],
      category: req.query.category as string | undefined,
      search: req.query.search as string | undefined,
    };
    const changes = await listChangesForRole(req.auth!, filters);
    return sendSuccess(res, { changes });
  } catch (err) {
    next(err);
  }
}

export async function getChange(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const detail = await getChangeDetailForRole(
      req.auth!,
      String(req.params.changeId),
    );
    return sendSuccess(res, detail);
  } catch (err) {
    next(err);
  }
}

export async function getReviewHistory(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const history = await listReviewHistory(req.auth!);
    return sendSuccess(res, { history });
  } catch (err) {
    next(err);
  }
}

export async function decideChange(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { decision, comment } = req.body as {
      decision: DecisionOutcome;
      comment: string;
    };
    const result = await recordChangeDecision(
      req.auth!,
      String(req.params.changeId),
      decision,
      comment,
    );
    return sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
}
