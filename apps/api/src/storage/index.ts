import crypto from "crypto";
import { env } from "../config/env.js";
import { LocalFileStorage } from "./local.storage.js";
import type { DocumentStorage } from "./storage.interface.js";

let storageInstance: DocumentStorage | null = null;

export function getDocumentStorage(): DocumentStorage {
  if (!storageInstance) {
    // Future cloud drivers (S3 / R2 / GCS) plug in cleanly here
    storageInstance = new LocalFileStorage(env.resolvedUploadDir);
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
