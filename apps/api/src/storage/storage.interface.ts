export interface PutObjectInput {
  key: string;
  body: Buffer;
  contentType: string;
}

export interface DocumentStorage {
  /**
   * Persist raw file bytes immutably under the given storage key.
   * Implementations must fail rather than overwrite an existing object.
   */
  putObject(input: PutObjectInput): Promise<void>;

  /**
   * Read the exact original bytes for a previously stored object.
   */
  getObject(key: string): Promise<Buffer>;

  /**
   * Remove an object (used for rollback cleanup if DB persistence fails).
   */
  deleteObject(key: string): Promise<void>;

  /**
   * Check whether an object exists in storage.
   */
  exists(key: string): Promise<boolean>;
}
