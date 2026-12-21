import type { NextFunction, Request, Response } from "express";
import {
  getComparisonStatus,
  getVersionChanges,
  runVersionComparison,
} from "../services/comparison.service.js";
import { sendSuccess } from "../utils/response.js";

export async function compareVersion(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await runVersionComparison({
      ctx: req.auth!,
      documentId: String(req.params.documentId),
      versionId: String(req.params.versionId),
      isRetry: false,
    });
    return sendSuccess(res, result, 200);
  } catch (err) {
    next(err);
  }
}

export async function retryVersionComparison(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await runVersionComparison({
      ctx: req.auth!,
      documentId: String(req.params.documentId),
      versionId: String(req.params.versionId),
      isRetry: true,
    });
    return sendSuccess(res, result, 200);
  } catch (err) {
    next(err);
  }
}

export async function comparisonStatus(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const status = await getComparisonStatus(
      req.auth!,
      String(req.params.documentId),
      String(req.params.versionId),
    );
    return sendSuccess(res, { comparison: status });
  } catch (err) {
    next(err);
  }
}

export async function versionChanges(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const changes = await getVersionChanges(
      req.auth!,
      String(req.params.documentId),
      String(req.params.versionId),
    );
    return sendSuccess(res, { changes });
  } catch (err) {
    next(err);
  }
}
