import { can } from '../domain/capabilities.js';
import type pg from 'pg';
import type { Readable } from 'node:stream';
import { forbidden, invalid, notFound } from '../shared/errors.js';
import { uploadRefused, type UploadPolicy } from '../domain/upload-policy.js';
import { peekHead } from '../shared/peek-stream.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { Principal } from '../domain/authorization.js';
import type { AttachmentRepository, AttachmentRow } from '../infrastructure/repositories/attachment-repository.js';
import type { DocumentRepository } from '../infrastructure/repositories/document-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { AttachmentStore } from '../infrastructure/storage/local-attachment-store.js';
import { streamZip, type ZipSource } from '../infrastructure/zip.js';
import { canOpenDocument } from './document-visibility.js';

/** Enough leading bytes to recognise a Windows, Linux or macOS program. */
const PROGRAM_SNIFF_BYTES = 4;

export class AttachmentService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly docs: DocumentRepository,
    private readonly attachments: AttachmentRepository,
    private readonly audit: AuditRepository,
    private readonly store: AttachmentStore,
    private readonly maxBytes: number,
    private readonly bulkZipLimits: { maxEntries: number; maxTotalBytes: number },
    private readonly listCap: number,
    private readonly uploads: UploadPolicy,
  ) {}

  async upload(p: Principal, documentId: string, file: { fileName: string; mimeType: string; data: Readable }): Promise<AttachmentRow> {
    if (uploadRefused(this.uploads, { fileName: file.fileName, mimeType: file.mimeType })) throw invalid('This file type is not allowed');
    const doc = await this.docs.detail(this.pool, documentId);
    if (!doc) throw notFound('Document not found');
    if (!can(p, 'files.upload', doc.siteId)) throw forbidden('Uploading files is not allowed for your account');
    if (!(await canOpenDocument(this.pool, this.docs, p, doc))) throw forbidden('No access to this document');
    const { head, stream } = await peekHead(file.data, PROGRAM_SNIFF_BYTES);
    if (uploadRefused(this.uploads, { fileName: file.fileName, mimeType: file.mimeType, head })) throw invalid('This file type is not allowed');
    // Staged first, so the content can be checked for an existing copy before anything is kept.
    const staged = await this.store.stage(stream, this.maxBytes);
    try {
      // Identical content already on record: the new row points at that stored copy and nothing is written again.
      const existing = await this.attachments.findBySha(this.pool, staged.sha256);
      const stored = existing
        ? { storageKey: existing.storageKey, byteSize: staged.byteSize, sha256: staged.sha256 }
        : await this.store.commit(staged, documentId, file.fileName);
      try {
        return await withTransaction(this.pool, async (tx) => {
          const row = await this.attachments.insert(tx, {
            documentId,
            fileName: file.fileName,
            mimeType: file.mimeType,
            byteSize: stored.byteSize,
            storageKey: stored.storageKey,
            sha256: stored.sha256,
            uploadedBy: p.id,
          });
          await this.audit.append(tx, {
            actorId: p.id,
            entity: 'attachment',
            entityId: row.id,
            action: 'upload',
            before: null,
            after: { documentId, fileName: file.fileName, byteSize: stored.byteSize, sha256: stored.sha256 },
          });
          return row;
        });
      } catch (err) {
        // No database row points at a copy written by this request, so do not leave it on disk.
        // A shared copy belongs to the earlier row and is kept.
        if (!existing) await this.store.remove(stored.storageKey).catch(() => undefined);
        throw err;
      }
    } finally {
      await this.store.discard(staged);
    }
  }

  async list(p: Principal, documentId: string): Promise<AttachmentRow[]> {
    const doc = await this.docs.detail(this.pool, documentId);
    if (!doc) throw notFound('Document not found');
    if (!(await canOpenDocument(this.pool, this.docs, p, doc))) throw forbidden('No access to this document');
    return this.attachments.listByDocument(this.pool, documentId, this.listCap);
  }

  async openDownload(p: Principal, attachmentId: string): Promise<{ row: AttachmentRow; stream: Readable }> {
    const row = await this.attachments.find(this.pool, attachmentId);
    if (!row) throw notFound('Attachment not found');
    const doc = await this.docs.detail(this.pool, row.documentId);
    if (!doc) throw notFound('Document not found');
    if (!can(p, 'files.download', doc.siteId)) throw forbidden('Downloading files is not allowed for your account');
    if (!(await canOpenDocument(this.pool, this.docs, p, doc))) throw forbidden('No access to this document');
    return { row, stream: this.store.openStream(row.storageKey) };
  }

  /** All of a document's files in one zip. A separate capability from downloading one file at a time. */
  /** The zip is streamed entry by entry from storage, so it is never held in memory whole. */
  async downloadAll(p: Principal, documentId: string): Promise<{ name: string; stream: AsyncIterable<Buffer> }> {
    const doc = await this.docs.detail(this.pool, documentId);
    if (!doc) throw notFound('Document not found');
    if (!can(p, 'files.downloadBulk', doc.siteId) || !can(p, 'files.download', doc.siteId)) throw forbidden('Downloading all files is not allowed for your account');
    if (!(await canOpenDocument(this.pool, this.docs, p, doc))) throw forbidden('No access to this document');
    // One row past the bulk limit is enough to refuse the download, so the query stays small.
    const rows = await this.attachments.listByDocument(this.pool, documentId, this.bulkZipLimits.maxEntries + 1);
    if (!rows.length) throw notFound('No files on this document');
    if (rows.length > this.bulkZipLimits.maxEntries)
      throw invalid(`This document has ${rows.length} files; download-all allows at most ${this.bulkZipLimits.maxEntries}. Download them one by one instead.`);
    const totalBytes = rows.reduce((sum, r) => sum + r.byteSize, 0);
    if (totalBytes > this.bulkZipLimits.maxTotalBytes)
      throw invalid(`These files total ${Math.ceil(totalBytes / 1048576)} MB; download-all allows at most ${Math.ceil(this.bulkZipLimits.maxTotalBytes / 1048576)} MB. Download them one by one instead.`);
    const used = new Map<string, number>();
    const entries: ZipSource[] = rows.map((r) => {
      const n = (used.get(r.fileName) ?? 0) + 1;
      used.set(r.fileName, n);
      const dot = r.fileName.lastIndexOf('.');
      const name = n === 1 ? r.fileName : dot > 0 ? `${r.fileName.slice(0, dot)} (${n})${r.fileName.slice(dot)}` : `${r.fileName} (${n})`;
      return { name: name.replace(/[\\/]/g, '_'), open: () => this.store.openStream(r.storageKey) };
    });
    await withTransaction(this.pool, (tx) => this.audit.append(tx, { actorId: p.id, entity: 'document', entityId: documentId, action: 'download_all', before: null, after: { count: rows.length } }));
    return { name: `${doc.number ?? documentId}.zip`, stream: streamZip(entries) };
  }
}
