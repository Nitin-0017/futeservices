import type { DocumentCategory } from "@prisma/client";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { buildStorageKey, getDocumentStorage } from "../storage/index.js";
import type { AuthenticatedContext } from "../types/express.js";
import { BadRequestError, NotFoundError } from "../utils/errors.js";
import { validateAndExtractUpload } from "../utils/fileExtractor.js";
import { logger } from "../utils/logger.js";
import { mapDocument, mapDocumentVersion } from "../utils/mappers.js";

function formatVersionNumber(index: number): string {
  return `v${index}.0`;
}

/**
 * Creates a new Document and its immutable Version 1 inside the authenticated
 * user's organisation. Validates file signature & text before writing storage;
 * rolls back the stored file safely if the database transaction fails.
 */
export async function createDocumentWithInitialVersion(params: {
  ctx: AuthenticatedContext;
  projectId: string;
  title: string;
  category: DocumentCategory;
  note?: string;
  file?: { originalname: string; buffer: Buffer };
}) {
  const { ctx, projectId, title, category, note, file } = params;

  if (!file) {
    throw new BadRequestError("Please attach a .txt or text-based .pdf file.");
  }

  // Verify project ownership inside authenticated organisation first
  const project = await prisma.project.findFirst({
    where: { id: projectId, organisationId: ctx.organisationId },
    select: { id: true, name: true },
  });

  if (!project) {
    throw new NotFoundError("Project not found.");
  }

  const extracted = await validateAndExtractUpload({
    originalName: file.originalname,
    buffer: file.buffer,
    maxSizeBytes: env.maxUploadSizeBytes,
  });

  const storage = getDocumentStorage();
  const storageKey = buildStorageKey(
    ctx.organisationId,
    project.id,
    extracted.fileType,
  );

  // Store bytes immutably before opening DB transaction
  await storage.putObject({
    key: storageKey,
    body: file.buffer,
    contentType: extracted.mimeType,
  });

  try {
    const result = await prisma.$transaction(async (tx) => {
      const document = await tx.document.create({
        data: {
          organisationId: ctx.organisationId,
          projectId: project.id,
          title,
          category,
        },
      });

      const version = await tx.documentVersion.create({
        data: {
          organisationId: ctx.organisationId,
          projectId: project.id,
          documentId: document.id,
          versionNumber: formatVersionNumber(1),
          versionIndex: 1,
          fileName: extracted.safeFileName,
          fileType: extracted.fileType,
          mimeType: extracted.mimeType,
          fileSizeBytes: extracted.fileSizeBytes,
          checksumSha256: extracted.checksumSha256,
          storageKey,
          uploadedByUserId: ctx.userId,
          uploadedByName: ctx.name,
          uploadedByRole: ctx.role,
          note: note?.trim() || "Initial uploaded baseline document.",
          status: "baseline",
          fullText: extracted.extractedText,
        },
        include: { clauses: true },
      });

      const updatedDoc = await tx.document.update({
        where: { id: document.id },
        data: { latestVersionId: version.id },
      });

      await tx.auditLog.create({
        data: {
          organisationId: ctx.organisationId,
          projectId: project.id,
          actorUserId: ctx.userId,
          actorName: ctx.name,
          actorRole: ctx.role,
          action: `Uploaded document: ${title}`,
          resourceType: "DocumentVersion",
          resourceId: version.id,
          detail: `${extracted.safeFileName} (${formatVersionNumber(1)}) stored for ${project.name}.`,
        },
      });

      return { document: updatedDoc, version };
    });

    return {
      document: mapDocument(result.document),
      version: mapDocumentVersion(result.version),
    };
  } catch (err) {
    // Clean up orphaned file so storage and DB remain consistent
    await storage.deleteObject(storageKey).catch((cleanupErr) => {
      logger.error("storage_cleanup_failed", {
        storageKey,
        errorMessage:
          cleanupErr instanceof Error ? cleanupErr.message : String(cleanupErr),
      });
    });
    throw err;
  }
}

/**
 * Appends a new immutable version (v2.0, v3.0, ...) to an existing document.
 * Locks the parent Document row with FOR UPDATE inside a transaction so
 * concurrent uploads never collide on versionIndex / versionNumber.
 */
export async function uploadNewDocumentVersion(params: {
  ctx: AuthenticatedContext;
  documentId: string;
  note?: string;
  file?: { originalname: string; buffer: Buffer };
}) {
  const { ctx, documentId, note, file } = params;

  if (!file) {
    throw new BadRequestError("Please attach a .txt or text-based .pdf file.");
  }

  const document = await prisma.document.findFirst({
    where: { id: documentId, organisationId: ctx.organisationId },
    select: { id: true, projectId: true, title: true },
  });

  if (!document) {
    throw new NotFoundError("Document not found.");
  }

  const extracted = await validateAndExtractUpload({
    originalName: file.originalname,
    buffer: file.buffer,
    maxSizeBytes: env.maxUploadSizeBytes,
  });

  const storage = getDocumentStorage();
  const storageKey = buildStorageKey(
    ctx.organisationId,
    document.projectId,
    extracted.fileType,
  );

  await storage.putObject({
    key: storageKey,
    body: file.buffer,
    contentType: extracted.mimeType,
  });

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Serialize version numbering for this document across concurrent requests
      await tx.$queryRaw`
        SELECT id FROM documents
        WHERE id = ${document.id} AND "organisationId" = ${ctx.organisationId}
        FOR UPDATE
      `;

      const latest = await tx.documentVersion.findFirst({
        where: {
          documentId: document.id,
          organisationId: ctx.organisationId,
        },
        orderBy: { versionIndex: "desc" },
        select: { versionIndex: true },
      });

      const nextIndex = (latest?.versionIndex ?? 0) + 1;
      const nextVersionNumber = formatVersionNumber(nextIndex);

      const version = await tx.documentVersion.create({
        data: {
          organisationId: ctx.organisationId,
          projectId: document.projectId,
          documentId: document.id,
          versionNumber: nextVersionNumber,
          versionIndex: nextIndex,
          fileName: extracted.safeFileName,
          fileType: extracted.fileType,
          mimeType: extracted.mimeType,
          fileSizeBytes: extracted.fileSizeBytes,
          checksumSha256: extracted.checksumSha256,
          storageKey,
          uploadedByUserId: ctx.userId,
          uploadedByName: ctx.name,
          uploadedByRole: ctx.role,
          note: note?.trim() || `Uploaded revised version ${nextVersionNumber}.`,
          status: nextIndex === 1 ? "baseline" : "awaiting_comparison",
          fullText: extracted.extractedText,
        },
        include: { clauses: true },
      });

      const updatedDoc = await tx.document.update({
        where: { id: document.id },
        data: { latestVersionId: version.id },
      });

      await tx.project.update({
        where: { id: document.projectId },
        data: { latestVersionNumber: nextVersionNumber },
      });

      await tx.auditLog.create({
        data: {
          organisationId: ctx.organisationId,
          projectId: document.projectId,
          actorUserId: ctx.userId,
          actorName: ctx.name,
          actorRole: ctx.role,
          action: `Uploaded revision ${nextVersionNumber} of ${document.title}`,
          resourceType: "DocumentVersion",
          resourceId: version.id,
          detail: `${extracted.safeFileName} appended without overwriting previous versions.`,
        },
      });

      return { document: updatedDoc, version };
    });

    return {
      document: mapDocument(result.document),
      version: mapDocumentVersion(result.version),
    };
  } catch (err) {
    await storage.deleteObject(storageKey).catch((cleanupErr) => {
      logger.error("storage_cleanup_failed", {
        storageKey,
        errorMessage:
          cleanupErr instanceof Error ? cleanupErr.message : String(cleanupErr),
      });
    });
    throw err;
  }
}

export async function getDocumentVersionDetail(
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
    include: {
      clauses: { orderBy: { sortOrder: "asc" } },
    },
  });

  if (!version) {
    throw new NotFoundError("Document version not found.");
  }

  return mapDocumentVersion(version);
}

export async function getDocumentVersionDownload(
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
      fileName: true,
      fileType: true,
      mimeType: true,
      storageKey: true,
      fullText: true,
    },
  });

  if (!version) {
    throw new NotFoundError("Document version not found.");
  }

  const mimeType =
    version.mimeType ??
    (version.fileType === "pdf"
      ? "application/pdf"
      : "text/plain; charset=utf-8");

  if (!version.storageKey) {
    throw new NotFoundError("Original file is not available for download.");
  }

  const storage = getDocumentStorage();
  const exists = await storage.exists(version.storageKey);
  if (!exists) {
    logger.error("stored_file_missing", {
      versionId: version.id,
      organisationId: ctx.organisationId,
    });
    throw new NotFoundError("Original file could not be located in storage.");
  }

  const bytes = await storage.getObject(version.storageKey);

  return {
    fileName: version.fileName,
    mimeType,
    bytes,
  };
}
