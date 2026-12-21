import type { ChangeStatus, DecisionOutcome, Department, Prisma, Role } from "@prisma/client";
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
function buildChangeScopeForRole(
  organisationId: string,
  role: Role,
): Prisma.DetectedChangeWhereInput {
  if (role === "marketing") {
    return {
      organisationId,
      status: "approved",
      impacts: { some: { department: "Marketing" } },
    };
  }
  if (role === "sales") {
    return {
      organisationId,
      status: "approved",
      impacts: { some: { department: "Sales" } },
    };
  }
  return { organisationId };
}

/**
 * Filter review decisions according to role permissions so Marketing and Sales
 * can never see rejected decisions or rejection comments.
 */
function buildDecisionScopeForRole(
  organisationId: string,
  role: Role,
): Prisma.ReviewDecisionWhereInput {
  if (role === "marketing") {
    return {
      organisationId,
      decision: "approved",
      change: { impacts: { some: { department: "Marketing" } } },
    };
  }
  if (role === "sales") {
    return {
      organisationId,
      decision: "approved",
      change: { impacts: { some: { department: "Sales" } } },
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

export interface ListChangesFilters {
  status?: ChangeStatus | "all";
  projectId?: string;
  department?: Department;
  category?: string;
  search?: string;
}

export async function listChangesForRole(
  ctx: AuthenticatedContext,
  filters: ListChangesFilters,
) {
  const baseScope = buildChangeScopeForRole(ctx.organisationId, ctx.role);
  const andConditions: Prisma.DetectedChangeWhereInput[] = [baseScope];

  // For Marketing/Sales, baseScope already locks status="approved" and department
  if (
    (ctx.role === "designer" || ctx.role === "reviewer") &&
    filters.status &&
    filters.status !== "all"
  ) {
    andConditions.push({ status: filters.status });
  }

  if (filters.projectId) {
    andConditions.push({ projectId: filters.projectId });
  }

  if (filters.department) {
    andConditions.push({
      impacts: { some: { department: filters.department } },
    });
  }

  if (filters.category) {
    andConditions.push({
      category: { equals: filters.category, mode: "insensitive" },
    });
  }

  if (filters.search) {
    const q = filters.search.trim();
    if (q) {
      andConditions.push({
        OR: [
          { summary: { contains: q, mode: "insensitive" } },
          { attribute: { contains: q, mode: "insensitive" } },
          { category: { contains: q, mode: "insensitive" } },
          { project: { name: { contains: q, mode: "insensitive" } } },
          { document: { title: { contains: q, mode: "insensitive" } } },
        ],
      });
    }
  }

  const changes = await prisma.detectedChange.findMany({
    where: { AND: andConditions },
    include: {
      impacts: true,
      project: { select: { name: true, code: true } },
      document: { select: { title: true } },
      reviewDecisions: {
        orderBy: { decidedAt: "desc" },
        take: 1,
      },
    },
    orderBy: [{ detectedAt: "desc" }, { id: "asc" }],
  });

  return changes.map((c) => ({
    ...mapDetectedChange(c),
    projectName: c.project.name,
    projectCode: c.project.code,
    documentTitle: c.document.title,
    latestDecision:
      c.reviewDecisions[0] &&
      ((ctx.role !== "marketing" && ctx.role !== "sales") ||
        c.reviewDecisions[0].decision === "approved")
        ? mapReviewDecision(c.reviewDecisions[0])
        : null,
  }));
}

export async function getChangeDetailForRole(
  ctx: AuthenticatedContext,
  changeId: string,
) {
  const baseScope = buildChangeScopeForRole(ctx.organisationId, ctx.role);

  const change = await prisma.detectedChange.findFirst({
    where: {
      AND: [baseScope, { id: changeId }],
    },
    include: {
      impacts: true,
      project: { select: { name: true, code: true } },
      document: { select: { title: true } },
      reviewDecisions: {
        orderBy: { decidedAt: "desc" },
      },
    },
  });

  if (!change) {
    throw new NotFoundError("Detected change not found.");
  }

  const decisions =
    ctx.role === "marketing" || ctx.role === "sales"
      ? change.reviewDecisions.filter((d) => d.decision === "approved")
      : change.reviewDecisions;

  return {
    change: {
      ...mapDetectedChange(change),
      projectName: change.project.name,
      projectCode: change.project.code,
      documentTitle: change.document.title,
    },
    decisions: decisions.map(mapReviewDecision),
  };
}

export async function listReviewHistory(ctx: AuthenticatedContext) {
  const decisions = await prisma.reviewDecision.findMany({
    where: { organisationId: ctx.organisationId },
    include: {
      project: { select: { name: true, code: true } },
      change: {
        select: {
          attribute: true,
          summary: true,
          fromVersionNumber: true,
          toVersionNumber: true,
          document: { select: { title: true } },
        },
      },
    },
    orderBy: { decidedAt: "desc" },
  });

  return decisions.map((d) => ({
    ...mapReviewDecision(d),
    previousStatus: "pending" as const,
    projectName: d.project.name,
    projectCode: d.project.code,
    documentTitle: d.change.document.title,
    changeAttribute: d.change.attribute,
    changeSummary: d.change.summary,
    fromVersionNumber: d.change.fromVersionNumber,
    toVersionNumber: d.change.toVersionNumber,
  }));
}

export async function getWorkspaceOverview(ctx: AuthenticatedContext) {
  const changeWhere = buildChangeScopeForRole(ctx.organisationId, ctx.role);
  const decisionWhere = buildDecisionScopeForRole(ctx.organisationId, ctx.role);

  // Filter audit logs for Marketing/Sales so rejected/pending details never leak
  const auditWhere: Prisma.AuditLogWhereInput =
    ctx.role === "marketing" || ctx.role === "sales"
      ? {
          organisationId: ctx.organisationId,
          action: { not: { startsWith: "Rejected" } },
        }
      : { organisationId: ctx.organisationId };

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
      where: decisionWhere,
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
      where: auditWhere,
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
 * Reviewer-only decision endpoint (RBAC enforced at route middleware level too).
 * Uses an atomic conditional update inside a single PostgreSQL transaction so
 * concurrent/duplicate decisions can never both succeed.
 */
export async function recordChangeDecision(
  ctx: AuthenticatedContext,
  changeId: string,
  decision: DecisionOutcome,
  comment: string,
) {
  const trimmedComment = comment.trim();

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

    // Atomic state transition prevents duplicate or conflicting concurrent decisions
    const transition = await tx.detectedChange.updateMany({
      where: {
        id: change.id,
        organisationId: ctx.organisationId,
        status: "pending",
      },
      data: { status: decision },
    });

    if (transition.count === 0) {
      throw new ConflictError(
        "Only pending changes can receive a review decision.",
      );
    }

    const updatedChange = await tx.detectedChange.findUniqueOrThrow({
      where: { id: change.id },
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
        comment: trimmedComment,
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
        detail: trimmedComment
          ? `${change.summary} — Reviewer comment: ${trimmedComment}`
          : change.summary,
      },
    });

    if (decision === "approved") {
      // Notify Designer plus ONLY the departments actually impacted by this change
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
          body: `${change.summary} (${change.previousValue || "None"} → ${change.newValue || "Removed"}). Approved by ${ctx.name}.${trimmedComment ? ` Note: ${trimmedComment}` : ""}`,
          type: "change_approved",
          href: `/projects/${change.projectId}?tab=changes&change=${change.id}`,
        },
      });
    } else {
      // Rejected changes notify Designer ONLY — never Marketing or Sales
      await tx.notification.create({
        data: {
          organisationId: ctx.organisationId,
          projectId: change.projectId,
          targetRoles: ["designer"],
          title: `Rejected change on ${change.project.name}: ${change.attribute}`,
          body: `${change.summary} was rejected by ${ctx.name}. Reason: ${trimmedComment}`,
          type: "change_rejected",
          href: `/review-desk?status=rejected&change=${change.id}`,
        },
      });
    }

    return {
      change: mapDetectedChange(updatedChange),
      decision: mapReviewDecision(reviewDecision),
    };
  });
}
