import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { PassThrough, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createHash, randomUUID } from 'node:crypto';

export interface StoredFile {
  storageKey: string;
  byteSize: number;
  sha256: string;
}

/** Binary object storage for attachments. Swap the implementation to move to S3 without touching services. */
export interface AttachmentStore {
  put(documentId: string, fileName: string, source: Readable): Promise<StoredFile>;
  openStream(storageKey: string): Readable;
}

/** Writes files under a configured local directory, namespaced per document, with sanitized names. */
export class LocalAttachmentStore implements AttachmentStore {
  constructor(private readonly rootDir: string) {}

  async put(documentId: string, fileName: string, source: Readable): Promise<StoredFile> {
    const safeName = fileName.replace(/[^\w.()[\] -]/g, '_').slice(-120) || 'file';
    const key = `${documentId}/${randomUUID()}-${safeName}`;
    const target = path.join(this.rootDir, key);
    await mkdir(path.dirname(target), { recursive: true });
    const hash = createHash('sha256');
    const tap = new PassThrough();
    tap.on('data', (chunk: Buffer) => hash.update(chunk));
    await pipeline(source, tap, createWriteStream(target));
    const info = await stat(target);
    return { storageKey: key, byteSize: info.size, sha256: hash.digest('hex') };
  }

  openStream(storageKey: string): Readable {
    const target = path.resolve(this.rootDir, storageKey);
    if (!target.startsWith(path.resolve(this.rootDir) + path.sep)) throw new Error('Invalid storage key');
    return createReadStream(target);
  }
}
