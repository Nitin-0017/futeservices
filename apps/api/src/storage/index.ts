import crypto from "crypto";
import { env } from "../config/env.js";
import { LocalFileStorage } from "./local.storage.js";
import { S3DocumentStorage } from "./s3.storage.js";
import type { DocumentStorage } from "./storage.interface.js";

let storageInstance: DocumentStorage | null = null;

export function getDocumentStorage(): DocumentStorage {
  if (!storageInstance) {
    if (env.STORAGE_DRIVER === "s3") {
      storageInstance = new S3DocumentStorage({
        bucket: env.S3_BUCKET,
        region: env.S3_REGION,
        endpoint: env.S3_ENDPOINT || undefined,
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
        forcePathStyle: env.S3_FORCE_PATH_STYLE,
        keyPrefix: env.S3_KEY_PREFIX,
      });
    } else {
      storageInstance = new LocalFileStorage(env.resolvedUploadDir);
    }
  }
  return storageInstance;
}

export function setDocumentStorageForTests(custom: DocumentStorage | null) {
  storageInstance = custom;
}

function safeSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64) || "unknown";
}

/**
 * Generates an immutable, collision-free, tenant-namespaced storage key
 * that never incorporates user-supplied filenames or paths.
 */
export function buildStorageKey(
  organisationId: string,
  projectId: string,
  extension: "txt" | "pdf",
): string {
  const id = crypto.randomUUID();
  return `${safeSegment(organisationId)}/${safeSegment(projectId)}/${id}.${extension}`;
}
