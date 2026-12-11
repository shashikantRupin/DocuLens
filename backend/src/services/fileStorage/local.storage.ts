import crypto from 'crypto';
import fs from 'fs';
import fsPromises from 'fs/promises';
import path from 'path';
import { env } from '../../config/env';
import { ForbiddenError, NotFoundError } from '../../utils/errors';
import { sanitizeFilename } from '../../utils/fileValidation';
import { SaveFileParams, StorageProvider, StoredFile } from './storage.interface';

export class LocalStorageProvider implements StorageProvider {
  private readonly baseDir: string;

  constructor(baseDir = env.LOCAL_STORAGE_DIR) {
    this.baseDir = path.resolve(baseDir);
  }

  private resolveSafePath(storageKey: string): string {
    const normalizedKey = storageKey.replace(/^[/\\]+/, '');
    const resolved = path.resolve(this.baseDir, normalizedKey);
    const basePrefix = this.baseDir.endsWith(path.sep)
      ? this.baseDir
      : `${this.baseDir}${path.sep}`;

    if (!resolved.startsWith(basePrefix)) {
      throw new ForbiddenError('Invalid storage path');
    }
    return resolved;
  }

  async save(params: SaveFileParams): Promise<StoredFile> {
    const safeName = sanitizeFilename(params.originalFilename);
    const uniqueSuffix = crypto.randomUUID();
    const relativeKey = path.posix.join(
      params.userId,
      params.documentId,
      `v${params.versionNumber}-${uniqueSuffix}-${safeName}`
    );

    const fullPath = this.resolveSafePath(relativeKey);
    await fsPromises.mkdir(path.dirname(fullPath), { recursive: true });
    await fsPromises.writeFile(fullPath, params.buffer);

    return {
      storageKey: relativeKey,
      provider: 'local',
      size: params.buffer.length,
      mimeType: params.mimeType,
    };
  }

  async readBuffer(storageKey: string): Promise<Buffer> {
    const fullPath = this.resolveSafePath(storageKey);
    try {
      return await fsPromises.readFile(fullPath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new NotFoundError('Stored document file not found');
      }
      throw err;
    }
  }

  async getReadStream(storageKey: string): Promise<NodeJS.ReadableStream> {
    const fullPath = this.resolveSafePath(storageKey);
    const exists = await this.exists(storageKey);
    if (!exists) {
      throw new NotFoundError('Stored document file not found');
    }
    return fs.createReadStream(fullPath);
  }

  async delete(storageKey: string): Promise<void> {
    if (!storageKey) return;
    const fullPath = this.resolveSafePath(storageKey);
    try {
      await fsPromises.unlink(fullPath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw err;
      }
    }
  }

  async exists(storageKey: string): Promise<boolean> {
    if (!storageKey) return false;
    const fullPath = this.resolveSafePath(storageKey);
    try {
      await fsPromises.access(fullPath, fs.constants.F_OK);
      return true;
    } catch {
      return false;
    }
  }
}
