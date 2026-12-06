import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createHash, randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { invalid } from '../../shared/errors.js';

export interface StoredFile {
  storageKey: string;
  byteSize: number;
  sha256: string;
}

/** Binary object storage for attachments. Swap the implementation to move to S3 without touching services. */
export interface AttachmentStore {
  put(documentId: string, fileName: string, source: Readable, maxBytes?: number): Promise<StoredFile>;
  openStream(storageKey: string): Readable;
  /** Deletes a stored object. Used to clean up a file whose database record was never committed. */
  remove(storageKey: string): Promise<void>;
}

/** Writes files under a configured local directory, namespaced per document, with sanitized names. */
export class LocalAttachmentStore implements AttachmentStore {
  constructor(private readonly rootDir: string) {}

  /**
   * Streams the upload to disk. The size limit is enforced while bytes arrive, so an oversized upload
   * is cut off and its partial file removed instead of being fully written first.
   */
  async put(documentId: string, fileName: string, source: Readable, maxBytes = Number.POSITIVE_INFINITY): Promise<StoredFile> {
    const safeName = fileName.replace(/[^\w.()[\] -]/g, '_').slice(-120) || 'file';
    const key = `${documentId}/${randomUUID()}-${safeName}`;
    const target = path.join(this.rootDir, key);
    await mkdir(path.dirname(target), { recursive: true });
    const hash = createHash('sha256');
    let total = 0;
    const limiter = new Transform({
      transform(chunk: Buffer, _enc, callback) {
        total += chunk.length;
        if (total > maxBytes) {
          callback(invalid('File exceeds the size limit'));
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
    const info = await stat(target);
    return { storageKey: key, byteSize: info.size, sha256: hash.digest('hex') };
  }

  openStream(storageKey: string): Readable {
    const target = path.resolve(this.rootDir, storageKey);
    if (!target.startsWith(path.resolve(this.rootDir) + path.sep)) throw new Error('Invalid storage key');
    return createReadStream(target);
  }

  async remove(storageKey: string): Promise<void> {
    const target = path.resolve(this.rootDir, storageKey);
    if (!target.startsWith(path.resolve(this.rootDir) + path.sep)) throw new Error('Invalid storage key');
    await rm(target, { force: true });
  }
}
