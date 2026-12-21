import type { NextFunction, Request, Response } from "express";
import {
  createDocumentFieldsSchema,
  uploadVersionFieldsSchema,
} from "../schemas/api.schemas.js";
import {
  createDocumentWithInitialVersion,
  getDocumentVersionDetail,
  getDocumentVersionDownload,
  uploadNewDocumentVersion,
} from "../services/document.service.js";
import { BadRequestError } from "../utils/errors.js";
import { sendSuccess } from "../utils/response.js";

export async function createDocument(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const parsed = createDocumentFieldsSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      throw new BadRequestError(
        "Document details failed validation.",
        parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      );
    }

    const result = await createDocumentWithInitialVersion({
      ctx: req.auth!,
      projectId: String(req.params.projectId),
      title: parsed.data.title,
      category: parsed.data.category,
      note: parsed.data.note,
      file: req.file
        ? { originalname: req.file.originalname, buffer: req.file.buffer }
        : undefined,
    });

    return sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
}

export async function createDocumentVersion(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const parsed = uploadVersionFieldsSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      throw new BadRequestError(
        "Version note failed validation.",
        parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      );
    }

    const result = await uploadNewDocumentVersion({
      ctx: req.auth!,
      documentId: String(req.params.documentId),
      note: parsed.data.note,
      file: req.file
        ? { originalname: req.file.originalname, buffer: req.file.buffer }
        : undefined,
    });

    return sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
}

export async function getDocumentVersion(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const version = await getDocumentVersionDetail(
      req.auth!,
      String(req.params.documentId),
      String(req.params.versionId),
    );
    return sendSuccess(res, { version });
  } catch (err) {
    next(err);
  }
}

export async function downloadDocumentVersion(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const file = await getDocumentVersionDownload(
      req.auth!,
      String(req.params.documentId),
      String(req.params.versionId),
    );

    const safeHeaderName = file.fileName.replace(/["\r\n]/g, "_");
    res.setHeader("Content-Type", file.mimeType);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${safeHeaderName}"`,
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Length", String(file.bytes.length));

    return res.status(200).send(file.bytes);
  } catch (err) {
    next(err);
  }
}
