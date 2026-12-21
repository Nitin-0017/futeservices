import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { env } from "../config/env.js";
import { AppError, BadRequestError } from "../utils/errors.js";

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxUploadSizeBytes,
    files: 1,
    fields: 10,
    fieldSize: 64 * 1024,
  },
}).single("file");

export function handleSingleFileUpload(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  uploader(req, res, (err: unknown) => {
    if (!err) {
      return next();
    }

    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return next(
          new AppError(
            413,
            "FILE_TOO_LARGE",
            `File exceeds the maximum allowed size of ${env.MAX_UPLOAD_SIZE_MB} MB.`,
          ),
        );
      }
      if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") {
        return next(
          new BadRequestError("Upload exactly one file using the 'file' field."),
        );
      }
      return next(new BadRequestError("Invalid file upload request."));
    }

    return next(err);
  });
}
