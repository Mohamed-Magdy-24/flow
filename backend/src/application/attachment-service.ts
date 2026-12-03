import { can } from '../domain/capabilities.js';
import type pg from 'pg';
import type { Readable } from 'node:stream';
import { forbidden, invalid, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { Principal } from '../domain/authorization.js';
import type { AttachmentRepository, AttachmentRow } from '../infrastructure/repositories/attachment-repository.js';
import type { DocumentRepository } from '../infrastructure/repositories/document-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { AttachmentStore } from '../infrastructure/storage/local-attachment-store.js';
import { canOpenDocument } from './document-visibility.js';

const BLOCKED_TYPES = new Set(['application/x-msdownload', 'application/x-executable', 'application/x-dosexec']);

export class AttachmentService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly docs: DocumentRepository,
    private readonly attachments: AttachmentRepository,
    private readonly audit: AuditRepository,
    private readonly store: AttachmentStore,
    private readonly maxBytes: number,
  ) {}

  async upload(p: Principal, documentId: string, file: { fileName: string; mimeType: string; data: Readable }): Promise<AttachmentRow> {
    if (BLOCKED_TYPES.has(file.mimeType)) throw invalid('This file type is not allowed');
    const doc = await this.docs.detail(this.pool, documentId);
    if (!doc) throw notFound('Document not found');
    if (!can(p, 'files.upload', doc.siteId)) throw forbidden('Uploading files is not allowed for your account');
    if (!(await canOpenDocument(this.pool, this.docs, p, doc))) throw forbidden('No access to this document');
    const stored = await this.store.put(documentId, file.fileName, file.data);
    if (stored.byteSize > this.maxBytes) throw invalid('File exceeds the size limit');
    return withTransaction(this.pool, async (tx) => {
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
  }

  async list(p: Principal, documentId: string): Promise<AttachmentRow[]> {
    const doc = await this.docs.detail(this.pool, documentId);
    if (!doc) throw notFound('Document not found');
    if (!(await canOpenDocument(this.pool, this.docs, p, doc))) throw forbidden('No access to this document');
    return this.attachments.listByDocument(this.pool, documentId);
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
}
