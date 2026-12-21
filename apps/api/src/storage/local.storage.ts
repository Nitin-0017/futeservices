import { constants as fsConstants } from "fs";
import fs from "fs/promises";
import path from "path";
import type { DocumentStorage, PutObjectInput } from "./storage.interface.js";

/**
 * Local filesystem implementation of DocumentStorage.
 * Stores files outside any publicly served frontend directory using unique
 * random storage keys and strict base-directory containment checks.
 */
export class LocalFileStorage implements DocumentStorage {
  private readonly baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = path.resolve(baseDir);
  }

  private resolveSafePath(storageKey: string): string {
    if (
      !storageKey ||
      storageKey.includes("\0") ||
      path.isAbsolute(storageKey) ||
      storageKey.includes("..")
    ) {
      throw new Error("Invalid storage key.");
    }

    const normalized = storageKey.replace(/\\/g, "/");
    const target = path.resolve(this.baseDir, normalized);

    if (target !== this.baseDir && !target.startsWith(this.baseDir + path.sep)) {
      throw new Error("Storage key escapes configured storage root.");
    }

    return target;
  }

  async putObject({ key, body }: PutObjectInput): Promise<void> {
    const filePath = this.resolveSafePath(key);
    await fs.mkdir(path.dirname(filePath), { recursive: true, mode: 0o700 });

    // Use exclusive write flag ("wx") so historical versions can never be overwritten
    const handle = await fs.open(filePath, "wx", 0o600);
    try {
      await handle.writeFile(body);
    } finally {
      await handle.close();
    }
  }

  async getObject(key: string): Promise<Buffer> {
    const filePath = this.resolveSafePath(key);
    return fs.readFile(filePath);
  }

  async deleteObject(key: string): Promise<void> {
    const filePath = this.resolveSafePath(key);
    try {
      await fs.unlink(filePath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
        throw err;
      }
    }
  }

  async exists(key: string): Promise<boolean> {
    const filePath = this.resolveSafePath(key);
    try {
      await fs.access(filePath, fsConstants.F_OK);
      return true;
    } catch {
      return false;
    }
  }
}
