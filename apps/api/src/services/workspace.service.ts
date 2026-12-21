import type { DecisionOutcome, Role } from "@prisma/client";
import { prisma } from "../config/prisma.js";
import type { AuthenticatedContext } from "../types/express.js";
import { ConflictError, NotFoundError } from "../utils/errors.js";
import {
  mapAuditLog,
  mapAuthenticatedUser,
  mapDetectedChange,
  mapDocument,
  mapDocumentVersion,
  mapNotification,
  mapOrganisation,
  mapProject,
  mapReviewDecision,
} from "../utils/mappers.js";

/**
 * Filter detected changes according to role permissions.
 * Marketing and Sales must ONLY see approved changes relevant to their department.
 */
function buildChangeScopeForRole(organisationId: string, role: Role) {
  if (role === "marketing") {
    return {
      organisationId,
      status: "approved" as const,
      impacts: { some: { department: "Marketing" as const } },
    };
  }
  if (role === "sales") {
    return {
      organisationId,
      status: "approved" as const,
      impacts: { some: { department: "Sales" as const } },
    };
  }
  return { organisationId };
}

export async function getOrganisationDetails(ctx: AuthenticatedContext) {
  const [organisation, memberships] = await Promise.all([
    prisma.organisation.findUnique({
      where: { id: ctx.organisationId },
    }),
    prisma.membership.findMany({
      where: { organisationId: ctx.organisationId, isActive: true },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            title: true,
            initials: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  if (!organisation) {
    throw new NotFoundError("Organisation not found.");
  }

  return {
    organisation: mapOrganisation(organisation),
    members: memberships.map((m) => mapAuthenticatedUser(m.user, m)),
  };
}

export async function listProjects(ctx: AuthenticatedContext) {
  const projects = await prisma.project.findMany({
    where: { organisationId: ctx.organisationId },
    orderBy: { updatedAt: "desc" },
  });

  return projects.map(mapProject);
}

export async function getProjectById(
  ctx: AuthenticatedContext,
  projectId: string,
) {
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      organisationId: ctx.organisationId,
    },
  });

  if (!project) {
    throw new NotFoundError("Project not found.");
  }

  return mapProject(project);
}

export async function listProjectDocuments(
  ctx: AuthenticatedContext,
  projectId: string,
) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, organisationId: ctx.organisationId },
    select: { id: true },
  });

  if (!project) {
    throw new NotFoundError("Project not found.");
  }

  const documents = await prisma.document.findMany({
    where: {
      projectId: project.id,
      organisationId: ctx.organisationId,
    },
    orderBy: { updatedAt: "desc" },
  });

  return documents.map(mapDocument);
}

export async function getDocumentById(
  ctx: AuthenticatedContext,
  documentId: string,
) {
  const document = await prisma.document.findFirst({
    where: {
      id: documentId,
      organisationId: ctx.organisationId,
    },
  });

  if (!document) {
    throw new NotFoundError("Document not found.");
  }

  return mapDocument(document);
}

export async function listDocumentVersions(
  ctx: AuthenticatedContext,
  documentId: string,
) {
  const document = await prisma.document.findFirst({
    where: {
      id: documentId,
      organisationId: ctx.organisationId,
    },
    select: { id: true },
  });

  if (!document) {
    throw new NotFoundError("Document not found.");
  }

  const versions = await prisma.documentVersion.findMany({
    where: {
      documentId: document.id,
      organisationId: ctx.organisationId,
    },
    include: {
      clauses: { orderBy: { sortOrder: "asc" } },
    },
    orderBy: { versionIndex: "desc" },
  });

  return versions.map(mapDocumentVersion);
}

export async function getWorkspaceOverview(ctx: AuthenticatedContext) {
  const changeWhere = buildChangeScopeForRole(ctx.organisationId, ctx.role);

  const [
    organisation,
    memberships,
    projects,
    documents,
    documentVersions,
    detectedChanges,
    reviewDecisions,
    notifications,
    auditLogs,
  ] = await Promise.all([
    prisma.organisation.findUnique({ where: { id: ctx.organisationId } }),
    prisma.membership.findMany({
      where: { organisationId: ctx.organisationId, isActive: true },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            title: true,
            initials: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.project.findMany({
      where: { organisationId: ctx.organisationId },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.document.findMany({
      where: { organisationId: ctx.organisationId },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.documentVersion.findMany({
      where: { organisationId: ctx.organisationId },
      include: { clauses: { orderBy: { sortOrder: "asc" } } },
      orderBy: { uploadedAt: "desc" },
    }),
    prisma.detectedChange.findMany({
      where: changeWhere,
      include: { impacts: true },
      orderBy: { detectedAt: "desc" },
    }),
    prisma.reviewDecision.findMany({
      where: { organisationId: ctx.organisationId },
      orderBy: { decidedAt: "desc" },
    }),
    prisma.notification.findMany({
      where: {
        organisationId: ctx.organisationId,
        targetRoles: { has: ctx.role },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.auditLog.findMany({
      where: { organisationId: ctx.organisationId },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  if (!organisation) {
    throw new NotFoundError("Organisation not found.");
  }

  return {
    organisation: mapOrganisation(organisation),
    organisationMembers: memberships.map((m) =>
      mapAuthenticatedUser(m.user, m),
    ),
    projects: projects.map(mapProject),
    documents: documents.map(mapDocument),
    documentVersions: documentVersions.map(mapDocumentVersion),
    detectedChanges: detectedChanges.map(mapDetectedChange),
    reviewDecisions: reviewDecisions.map(mapReviewDecision),
    notifications: notifications.map(mapNotification),
    auditLogs: auditLogs.map(mapAuditLog),
  };
}

export async function markNotificationRead(
  ctx: AuthenticatedContext,
  notificationId: string,
) {
  const existing = await prisma.notification.findFirst({
    where: {
      id: notificationId,
      organisationId: ctx.organisationId,
      targetRoles: { has: ctx.role },
    },
  });

  if (!existing) {
    throw new NotFoundError("Notification not found.");
  }

  const updated = await prisma.notification.update({
    where: { id: existing.id },
    data: { readAt: existing.readAt ?? new Date() },
  });

  return mapNotification(updated);
}

export async function markAllNotificationsRead(ctx: AuthenticatedContext) {
  await prisma.notification.updateMany({
    where: {
      organisationId: ctx.organisationId,
      targetRoles: { has: ctx.role },
      readAt: null,
    },
    data: { readAt: new Date() },
  });

  return { updated: true };
}

/**
 * Reviewer-only endpoint (RBAC enforced at route middleware level as well).
 * Records a decision inside a single transaction with tenant-scoped lookup,
 * creates an audit log entry, and dispatches role notifications on approval.
 */
export async function recordChangeDecision(
  ctx: AuthenticatedContext,
  changeId: string,
  decision: DecisionOutcome,
  comment: string,
) {
  return prisma.$transaction(async (tx) => {
    const change = await tx.detectedChange.findFirst({
      where: {
        id: changeId,
        organisationId: ctx.organisationId,
      },
      include: { impacts: true, project: true },
    });

    if (!change) {
      throw new NotFoundError("Detected change not found.");
    }

    if (change.status !== "pending") {
      throw new ConflictError(
        "Only pending changes can receive a review decision.",
      );
    }

    const updatedChange = await tx.detectedChange.update({
      where: { id: change.id },
      data: { status: decision },
      include: { impacts: true },
    });

    const reviewDecision = await tx.reviewDecision.create({
      data: {
        organisationId: ctx.organisationId,
        projectId: change.projectId,
        changeId: change.id,
        reviewerUserId: ctx.userId,
        reviewerName: ctx.name,
        reviewerEmail: ctx.email,
        decision,
        comment,
      },
    });

    await tx.auditLog.create({
      data: {
        organisationId: ctx.organisationId,
        projectId: change.projectId,
        actorUserId: ctx.userId,
        actorName: ctx.name,
        actorRole: ctx.role,
        action: `${decision === "approved" ? "Approved" : "Rejected"} change: ${change.attribute}`,
        resourceType: "DetectedChange",
        resourceId: change.id,
        detail: `${change.summary} — Reviewer comment: ${comment}`,
      },
    });

    if (decision === "approved") {
      const targetRoles = new Set<Role>(["designer"]);
      for (const imp of change.impacts) {
        if (imp.department === "Marketing") targetRoles.add("marketing");
        if (imp.department === "Sales") targetRoles.add("sales");
      }

      await tx.notification.create({
        data: {
          organisationId: ctx.organisationId,
          projectId: change.projectId,
          targetRoles: Array.from(targetRoles),
          title: `Approved change on ${change.project.name}: ${change.attribute}`,
          body: `${change.summary} (${change.previousValue} → ${change.newValue}). Approved by ${ctx.name}.`,
          type: "change_approved",
          href: `/projects/${change.projectId}?tab=changes&change=${change.id}`,
        },
      });
    }

    return {
      change: mapDetectedChange(updatedChange),
      decision: mapReviewDecision(reviewDecision),
    };
  });
}
