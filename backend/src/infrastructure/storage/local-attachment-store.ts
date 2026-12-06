import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createHash, randomUUID } from 'node:crypto';
import { invalid } from '../../shared/errors.js';

export interface StoredFile {
  storageKey: string;
  byteSize: number;
  sha256: string;
}

/** A file written to the staging area: not yet a stored object, so it can be checked and then kept or dropped. */
export interface StagedFile {
  path: string;
  byteSize: number;
  sha256: string;
}

/** Binary object storage for attachments. Swap the implementation to move to S3 without touching services. */
export interface AttachmentStore {
  /** Streams the content to a staging file, enforcing the size limit while bytes arrive. Nothing is kept yet. */
  stage(source: Readable, maxBytes?: number, tooLargeMessage?: string): Promise<StagedFile>;
  /** Moves a staged file into the store under a new key. */
  commit(staged: StagedFile, documentId: string, fileName: string): Promise<StoredFile>;
  /** Removes a staged file. Safe to call after commit, when there is nothing left to remove. */
  discard(staged: StagedFile): Promise<void>;
  put(documentId: string, fileName: string, source: Readable, maxBytes?: number): Promise<StoredFile>;
  openStream(storageKey: string): Readable;
  /** Deletes a stored file, for example when the database insert that should record it failed. */
  remove(storageKey: string): Promise<void>;
}

const STAGING_DIR = '.staging';

/** Writes files under a configured local directory, namespaced per document, with sanitized names. */
export class LocalAttachmentStore implements AttachmentStore {
  constructor(private readonly rootDir: string) {}

  /**
   * Streams the content into the staging area. The size limit is enforced while bytes arrive, so an oversized
   * upload is cut off and its partial file removed instead of being written in full.
   */
  async stage(source: Readable, maxBytes = Number.POSITIVE_INFINITY, tooLargeMessage = 'File exceeds the size limit'): Promise<StagedFile> {
    const dir = path.join(this.rootDir, STAGING_DIR);
    await mkdir(dir, { recursive: true });
    const target = path.join(dir, randomUUID());
    const hash = createHash('sha256');
    let total = 0;
    const limiter = new Transform({
      transform(chunk: Buffer, _enc, callback) {
        total += chunk.length;
        if (total > maxBytes) {
          callback(invalid(tooLargeMessage));
          return;
        }
        hash.update(chunk);
        callback(null, chunk);
      },
    });
    try {
      await pipeline(source, limiter, createWriteStream(target));
    } catch (err) {
      await rm(target, { force: true });
      throw err;
    }
    return { path: target, byteSize: total, sha256: hash.digest('hex') };
  }

  /** Moves a staged file to its permanent key. Only called once the file is known to be new. */
  async commit(staged: StagedFile, documentId: string, fileName: string): Promise<StoredFile> {
    const safeName = fileName.replace(/[^\w.()[\] -]/g, '_').slice(-120) || 'file';
    const key = `${documentId}/${randomUUID()}-${safeName}`;
    const target = this.resolveKey(key);
    await mkdir(path.dirname(target), { recursive: true });
    await rename(staged.path, target);
    return { storageKey: key, byteSize: staged.byteSize, sha256: staged.sha256 };
  }

  async discard(staged: StagedFile): Promise<void> {
    await rm(staged.path, { force: true });
  }

  /** Stage and commit in one step, for callers that always keep the file. */
  async put(documentId: string, fileName: string, source: Readable, maxBytes = Number.POSITIVE_INFINITY): Promise<StoredFile> {
    const staged = await this.stage(source, maxBytes);
    try {
      return await this.commit(staged, documentId, fileName);
    } finally {
      await this.discard(staged);
    }
  }

  openStream(storageKey: string): Readable {
    return createReadStream(this.resolveKey(storageKey));
  }

  async remove(storageKey: string): Promise<void> {
    await rm(this.resolveKey(storageKey), { force: true });
  }

  private resolveKey(storageKey: string): string {
    const target = path.resolve(this.rootDir, storageKey);
    if (!target.startsWith(path.resolve(this.rootDir) + path.sep)) throw new Error('Invalid storage key');
    return target;
  }
}
