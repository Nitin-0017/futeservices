import type { Department, Role } from "@prisma/client";
import { getComparisonProvider } from "../ai/comparison.provider.js";
import {
  deriveConfidenceLevel,
  type AiDetectedChange,
} from "../ai/comparison.schema.js";
import { prisma } from "../config/prisma.js";
import type { AuthenticatedContext } from "../types/express.js";
import {
  AppError,
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../utils/errors.js";
import { logger } from "../utils/logger.js";
import { mapDetectedChange, mapDocumentVersion } from "../utils/mappers.js";

function normalizeEvidenceQuote(quote: string, sourceText: string): {
  quote: string;
  uncertaintyNote: string | null;
} {
  const trimmed = quote.trim();
  if (!trimmed) {
    return { quote: "", uncertaintyNote: null };
  }

  // Soft grounding check: keep exact quote, note uncertainty if verbatim text isn't found
  const haystack = sourceText.replace(/\s+/g, " ").toLowerCase();
  const needle = trimmed.replace(/\s+/g, " ").toLowerCase();
  if (haystack.includes(needle)) {
    return { quote: trimmed, uncertaintyNote: null };
  }

  return {
    quote: trimmed,
    uncertaintyNote:
      "Supporting quote could not be matched verbatim against extracted document text; verify manually.",
  };
}

function buildImpactsToPersist(item: AiDetectedChange) {
  const byDept = new Map<
    Department,
    {
      department: Department;
      explanation: string;
      suggestedAction: string;
      isInferred: boolean;
      confidenceScore: number | null;
      uncertainty: string | null;
    }
  >();

  for (const imp of item.impacts) {
    byDept.set(imp.department, {
      department: imp.department,
      explanation: imp.impactDescription,
      suggestedAction: imp.suggestedAction,
      isInferred: imp.impactType !== "direct",
      confidenceScore: imp.confidence ?? item.confidence,
      uncertainty: imp.uncertainty ?? null,
    });
  }

  // Backfill concise impacts if model returned affectedDepartments without full impact entries
  for (const dept of item.affectedDepartments) {
    if (!byDept.has(dept)) {
      byDept.set(dept, {
        department: dept,
        explanation: item.description,
        suggestedAction:
          item.suggestedAction?.trim() ||
          `Review this ${item.category.toLowerCase()} change once approved.`,
        isInferred: item.impactType !== "direct",
        confidenceScore: item.confidence,
        uncertainty: item.uncertainty ?? null,
      });
    }
  }

  return Array.from(byDept.values());
}

function buildRoleFilterForChanges(
  organisationId: string,
  documentId: string,
  toVersionId: string,
  role: Role,
) {
  if (role === "marketing") {
    return {
      organisationId,
      documentId,
      toVersionId,
      status: "approved" as const,
      impacts: { some: { department: "Marketing" as const } },
    };
  }
  if (role === "sales") {
    return {
      organisationId,
      documentId,
      toVersionId,
      status: "approved" as const,
      impacts: { some: { department: "Sales" as const } },
    };
  }
  return {
    organisationId,
    documentId,
    toVersionId,
  };
}

export async function runVersionComparison(params: {
  ctx: AuthenticatedContext;
  documentId: string;
  versionId: string;
  isRetry: boolean;
}) {
  const { ctx, documentId, versionId, isRetry } = params;

  const targetVersion = await prisma.documentVersion.findFirst({
    where: {
      id: versionId,
      documentId,
      organisationId: ctx.organisationId,
    },
    include: {
      document: { select: { id: true, title: true, projectId: true } },
      project: { select: { id: true, name: true } },
    },
  });

  if (!targetVersion) {
    throw new NotFoundError("Document version not found.");
  }

  if (targetVersion.versionIndex <= 1) {
    throw new BadRequestError(
      "Cannot compare the initial baseline version because no previous version exists.",
    );
  }

  if (targetVersion.status === "compared") {
    throw new ConflictError(
      "This document version has already been compared. Duplicate comparisons are not allowed.",
    );
  }

  if (targetVersion.status === "processing") {
    throw new ConflictError(
      "A comparison for this document version is already in progress.",
    );
  }

  if (isRetry && targetVersion.status !== "failed") {
    throw new ConflictError(
      "Only failed comparisons can be retried.",
    );
  }

  const previousVersion = await prisma.documentVersion.findFirst({
    where: {
      documentId: targetVersion.documentId,
      organisationId: ctx.organisationId,
      versionIndex: { lt: targetVersion.versionIndex },
    },
    orderBy: { versionIndex: "desc" },
  });

  if (!previousVersion) {
    throw new BadRequestError(
      "No immediately preceding version could be found for comparison.",
    );
  }

  // Atomic state lock prevents concurrent duplicate comparisons on the same version
  const allowedSourceStatuses = isRetry
    ? (["failed"] as const)
    : (["awaiting_comparison", "failed"] as const);

  const lock = await prisma.documentVersion.updateMany({
    where: {
      id: targetVersion.id,
      organisationId: ctx.organisationId,
      status: { in: [...allowedSourceStatuses] },
    },
    data: {
      status: "processing",
      comparisonError: null,
    },
  });

  if (lock.count === 0) {
    throw new ConflictError(
      "Comparison state changed while starting. Please refresh and try again.",
    );
  }

  try {
    // Only extracted text and safe metadata are sent to OpenAI (never storageKey or disk paths)
    const aiResult = await getComparisonProvider().compare({
      documentTitle: targetVersion.document.title,
      fromVersionNumber: previousVersion.versionNumber,
      toVersionNumber: targetVersion.versionNumber,
      previousText: previousVersion.fullText,
      revisedText: targetVersion.fullText,
    });

    const persisted = await prisma.$transaction(async (tx) => {
      // Remove any stale records targeting this version so retries never duplicate
      await tx.detectedChange.deleteMany({
        where: {
          organisationId: ctx.organisationId,
          documentId: targetVersion.documentId,
          toVersionId: targetVersion.id,
        },
      });

      const createdChanges = [];

      for (const item of aiResult.changes) {
        const oldEv = normalizeEvidenceQuote(
          item.oldEvidence,
          previousVersion.fullText,
        );
        const newEv = normalizeEvidenceQuote(
          item.newEvidence,
          targetVersion.fullText,
        );

        const groundingNotes = [
          item.uncertainty?.trim() || null,
          oldEv.uncertaintyNote,
          newEv.uncertaintyNote,
        ].filter(Boolean) as string[];

        const combinedUncertainty =
          groundingNotes.length > 0 ? groundingNotes.join(" ") : null;

        const isUnchanged = item.changeType === "unchanged";
        const confidenceLevel = deriveConfidenceLevel(item.confidence);
        const impactsData = isUnchanged ? [] : buildImpactsToPersist(item);

        const change = await tx.detectedChange.create({
          data: {
            organisationId: ctx.organisationId,
            projectId: targetVersion.projectId,
            documentId: targetVersion.documentId,
            fromVersionId: previousVersion.id,
            toVersionId: targetVersion.id,
            fromVersionNumber: previousVersion.versionNumber,
            toVersionNumber: targetVersion.versionNumber,
            changeType: item.changeType,
            category: item.category,
            attribute: item.attribute?.trim() || item.category,
            summary: item.description,
            previousValue: item.oldValue,
            newValue: item.newValue,
            originalSectionRef: item.section,
            originalQuote: oldEv.quote,
            revisedSectionRef: item.section,
            revisedQuote: newEv.quote,
            // CRITICAL: AI detections NEVER auto-approve
            status: isUnchanged ? "unchanged" : "pending",
            confidence: confidenceLevel,
            confidenceScore: item.confidence,
            uncertainty: combinedUncertainty,
            confidenceNote:
              combinedUncertainty ??
              (item.impactType === "direct"
                ? `Direct document comparison (${Math.round(item.confidence * 100)}% confidence).`
                : `Inferred interpretation (${Math.round(item.confidence * 100)}% confidence).`),
            explicitFact: item.description,
            impacts: {
              create: impactsData,
            },
          },
          include: { impacts: true },
        });

        createdChanges.push(change);
      }

      const updatedVersion = await tx.documentVersion.update({
        where: { id: targetVersion.id },
        data: {
          status: "compared",
          comparedFromVersionId: previousVersion.id,
          comparedAt: new Date(),
          comparisonError: null,
        },
        include: { clauses: true },
      });

      const pendingCount = createdChanges.filter(
        (c) => c.status === "pending",
      ).length;
      const unchangedCount = createdChanges.filter(
        (c) => c.status === "unchanged",
      ).length;

      await tx.auditLog.create({
        data: {
          organisationId: ctx.organisationId,
          projectId: targetVersion.projectId,
          actorUserId: ctx.userId,
          actorName: ctx.name,
          actorRole: ctx.role,
          action: `${isRetry ? "Retried and completed" : "Completed"} comparison ${previousVersion.versionNumber} → ${targetVersion.versionNumber}`,
          resourceType: "DocumentVersion",
          resourceId: targetVersion.id,
          detail: `${pendingCount} pending change${pendingCount === 1 ? "" : "s"} and ${unchangedCount} unchanged item${unchangedCount === 1 ? "" : "s"} recorded for ${targetVersion.document.title}.`,
        },
      });

      if (pendingCount > 0) {
        await tx.notification.create({
          data: {
            organisationId: ctx.organisationId,
            projectId: targetVersion.projectId,
            targetRoles: ["reviewer"],
            title: `${pendingCount} change${pendingCount === 1 ? "" : "s"} awaiting review on ${targetVersion.project.name}`,
            body: `Comparison of ${targetVersion.document.title} (${previousVersion.versionNumber} → ${targetVersion.versionNumber}) completed. All changes remain pending reviewer sign-off.`,
            type: "review_required",
            href: `/projects/${targetVersion.projectId}?tab=changes`,
          },
        });
      }

      return { version: updatedVersion, changes: createdChanges };
    });

    return {
      version: mapDocumentVersion(persisted.version),
      comparedFromVersionNumber: previousVersion.versionNumber,
      changes: persisted.changes.map(mapDetectedChange),
    };
  } catch (err) {
    const safeMessage =
      err instanceof AppError
        ? err.message
        : "Comparison failed unexpectedly. Your uploaded document is preserved; please retry.";

    await prisma.documentVersion
      .update({
        where: { id: targetVersion.id },
        data: {
          status: "failed",
          comparisonError: safeMessage,
        },
      })
      .catch((dbErr) => {
        logger.error("comparison_failure_status_update_failed", {
          versionId: targetVersion.id,
          errorMessage: dbErr instanceof Error ? dbErr.message : String(dbErr),
        });
      });

    await prisma.auditLog
      .create({
        data: {
          organisationId: ctx.organisationId,
          projectId: targetVersion.projectId,
          actorUserId: ctx.userId,
          actorName: ctx.name,
          actorRole: ctx.role,
          action: `Comparison failed for ${targetVersion.versionNumber}`,
          resourceType: "DocumentVersion",
          resourceId: targetVersion.id,
          detail: safeMessage,
        },
      })
      .catch(() => {});

    throw err;
  }
}

export async function getComparisonStatus(
  ctx: AuthenticatedContext,
  documentId: string,
  versionId: string,
) {
  const version = await prisma.documentVersion.findFirst({
    where: {
      id: versionId,
      documentId,
      organisationId: ctx.organisationId,
    },
    select: {
      id: true,
      documentId: true,
      versionNumber: true,
      versionIndex: true,
      status: true,
      comparisonError: true,
      comparedFromVersionId: true,
      comparedAt: true,
    },
  });

  if (!version) {
    throw new NotFoundError("Document version not found.");
  }

  let comparedFromVersionNumber: string | null = null;
  if (version.comparedFromVersionId) {
    const prev = await prisma.documentVersion.findFirst({
      where: {
        id: version.comparedFromVersionId,
        organisationId: ctx.organisationId,
      },
      select: { versionNumber: true },
    });
    comparedFromVersionNumber = prev?.versionNumber ?? null;
  }

  const changeWhere = buildRoleFilterForChanges(
    ctx.organisationId,
    documentId,
    versionId,
    ctx.role,
  );
  const [totalChanges, pendingChanges, approvedChanges] = await Promise.all([
    prisma.detectedChange.count({ where: changeWhere }),
    prisma.detectedChange.count({
      where: { ...changeWhere, status: "pending" },
    }),
    prisma.detectedChange.count({
      where: { ...changeWhere, status: "approved" },
    }),
  ]);

  return {
    versionId: version.id,
    documentId: version.documentId,
    versionNumber: version.versionNumber,
    status: version.status,
    comparedFromVersionId: version.comparedFromVersionId,
    comparedFromVersionNumber,
    comparedAt: version.comparedAt ? version.comparedAt.toISOString() : null,
    comparisonError: version.comparisonError,
    counts: {
      total: totalChanges,
      pending: pendingChanges,
      approved: approvedChanges,
    },
  };
}

export async function getVersionChanges(
  ctx: AuthenticatedContext,
  documentId: string,
  versionId: string,
) {
  const version = await prisma.documentVersion.findFirst({
    where: {
      id: versionId,
      documentId,
      organisationId: ctx.organisationId,
    },
    select: { id: true },
  });

  if (!version) {
    throw new NotFoundError("Document version not found.");
  }

  const changes = await prisma.detectedChange.findMany({
    where: buildRoleFilterForChanges(
      ctx.organisationId,
      documentId,
      versionId,
      ctx.role,
    ),
    include: { impacts: true },
    orderBy: { detectedAt: "desc" },
  });

  return changes.map(mapDetectedChange);
}
