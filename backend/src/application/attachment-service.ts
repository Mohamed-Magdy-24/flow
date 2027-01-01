import type { PaperFacts } from '../domain/rules/condition.js';
import { can } from '../domain/capabilities.js';
import type pg from 'pg';
import type { Readable } from 'node:stream';
import { forbidden, forbiddenBecause, invalid, notFound } from '../shared/errors.js';
import { uploadRefused, type UploadPolicy } from '../domain/upload-policy.js';
import { peekHead } from '../shared/peek-stream.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { Principal } from '../domain/authorization.js';
import type { AttachmentRepository, AttachmentRow } from '../infrastructure/repositories/attachment-repository.js';
import type { DocumentRepository } from '../infrastructure/repositories/document-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { DmRepository } from '../infrastructure/repositories/dm-repository.js';
import type { AttachmentStore } from '../infrastructure/storage/local-attachment-store.js';
import { streamZip, type ZipSource } from '../infrastructure/zip.js';
import { canOpenDocument } from './document-visibility.js';

/** Enough leading bytes to recognise a Windows, Linux or macOS program. */
const PROGRAM_SNIFF_BYTES = 4;


/** The paper an attachment belongs to, in the shape a rule's condition reads. */
const factsOf = (doc: { id: string; siteId: string; departmentId: string | null; docTypeId: string; status: string; creatorId: string; amount?: string | null; currentStep?: number | null }): PaperFacts => ({
  id: doc.id,
  siteId: doc.siteId,
  departmentId: doc.departmentId,
  documentTypeId: doc.docTypeId,
  status: doc.status,
  creatorId: doc.creatorId,
  amount: doc.amount === null || doc.amount === undefined ? null : Number(doc.amount),
  stepNo: doc.currentStep ?? null,
});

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
    private readonly dms: DmRepository,
  ) {}

  /**
   * A file sent into a chat (his section 14). It belongs to the conversation, so it is stored in
   * dm_attachments and only the two people in that conversation can read it back.
   */
  async uploadToConversation(p: Principal, conversationId: string, file: { fileName: string; mimeType: string; data: Readable }): Promise<{ id: string; fileName: string; mimeType: string; byteSize: number }> {
    if (!can(p, 'communication.dm')) throw forbidden('Direct messages are not allowed for your account');
    if (!(await this.dms.isParticipant(this.pool, conversationId, p.id))) throw forbidden('Not a participant');
    if (uploadRefused(this.uploads, { fileName: file.fileName, mimeType: file.mimeType })) throw invalid('This file type is not allowed');
    const { head, stream } = await peekHead(file.data, PROGRAM_SNIFF_BYTES);
    if (uploadRefused(this.uploads, { fileName: file.fileName, mimeType: file.mimeType, head })) throw invalid('This file type is not allowed');
    const staged = await this.store.stage(stream, this.maxBytes);
    const stored = await this.store.commit(staged, `dm-${conversationId}`, file.fileName);
    const r = await this.pool.query(
      `INSERT INTO dm_attachments (conversation_id, file_name, mime_type, byte_size, storage_key, sha256, uploaded_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [conversationId, file.fileName, file.mimeType, stored.byteSize, stored.storageKey, stored.sha256, p.id],
    );
    return { id: r.rows[0].id as string, fileName: file.fileName, mimeType: file.mimeType, byteSize: stored.byteSize };
  }

  /** A chat file, for one of the two people in that chat. */
  async openConversationDownload(p: Principal, attachmentId: string): Promise<{ fileName: string; byteSize: number; sha256: string; stream: Readable }> {
    const r = await this.pool.query(
      'SELECT conversation_id, file_name, byte_size, storage_key, sha256 FROM dm_attachments WHERE id = $1',
      [attachmentId],
    );
    const row = r.rows[0];
    if (!row) throw notFound('File not found');
    if (!(await this.dms.isParticipant(this.pool, row.conversation_id as string, p.id))) throw notFound('File not found');
    return {
      fileName: row.file_name as string, byteSize: Number(row.byte_size), sha256: row.sha256 as string,
      stream: this.store.openStream(row.storage_key as string),
    };
  }

  async upload(p: Principal, documentId: string, file: { fileName: string; mimeType: string; data: Readable; slotKey?: string | null }): Promise<AttachmentRow> {
    if (uploadRefused(this.uploads, { fileName: file.fileName, mimeType: file.mimeType })) throw invalid('This file type is not allowed');
    const doc = await this.docs.detail(this.pool, documentId);
    if (!doc) throw notFound('Document not found');
    if (!can(p, 'files.upload', doc.siteId, factsOf(doc))) throw forbidden('Uploading files is not allowed for your account');
    if (!(await canOpenDocument(this.pool, this.docs, p, doc))) throw forbiddenBecause('no_document_access', 'No access to this document');
    // A file uploaded into a named slot must name a slot this paper type declares.
    const slotKey = file.slotKey ?? null;
    if (slotKey !== null) {
      const type = await this.docs.findTypeById(this.pool, doc.docTypeId);
      if (!type?.attachmentSlots.some((slot) => slot.key === slotKey)) throw invalid('This document type has no such attachment slot', { slot: 'unknown' });
    }
    const { head, stream } = await peekHead(file.data, PROGRAM_SNIFF_BYTES);
    if (uploadRefused(this.uploads, { fileName: file.fileName, mimeType: file.mimeType, head })) throw invalid('This file type is not allowed');
    // Staged first, so a rejected or oversized upload never reaches the stored files.
    const staged = await this.store.stage(stream, this.maxBytes);
    try {
      // Every attachment keeps its own stored copy (storage keys are unique per row), so the same file
      // can be attached to several documents.
      const stored = await this.store.commit(staged, documentId, file.fileName);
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
            slotKey,
          });
          await this.audit.append(tx, {
            actorId: p.id,
            entity: 'attachment',
            entityId: row.id,
            action: 'upload',
            before: null,
            after: { documentId, fileName: file.fileName, byteSize: stored.byteSize, sha256: stored.sha256, slotKey },
          });
          return row;
        });
      } catch (err) {
        // No database row points at the copy written by this request, so do not leave it on disk.
        await this.store.remove(stored.storageKey).catch(() => undefined);
        throw err;
      }
    } finally {
      await this.store.discard(staged);
    }
  }

  async list(p: Principal, documentId: string): Promise<AttachmentRow[]> {
    const doc = await this.docs.detail(this.pool, documentId);
    if (!doc) throw notFound('Document not found');
    if (!(await canOpenDocument(this.pool, this.docs, p, doc))) throw forbiddenBecause('no_document_access', 'No access to this document');
    return this.attachments.listByDocument(this.pool, documentId, this.listCap);
  }

  async openDownload(p: Principal, attachmentId: string): Promise<{ row: AttachmentRow; stream: Readable }> {
    const row = await this.attachments.find(this.pool, attachmentId);
    if (!row) throw notFound('Attachment not found');
    const doc = await this.docs.detail(this.pool, row.documentId);
    if (!doc) throw notFound('Document not found');
    if (!can(p, 'files.download', doc.siteId, factsOf(doc))) throw forbiddenBecause('cannot_download_archive', 'Downloading files is not allowed for your account');
    if (!(await canOpenDocument(this.pool, this.docs, p, doc))) throw forbiddenBecause('no_document_access', 'No access to this document');
    return { row, stream: this.store.openStream(row.storageKey) };
  }

  /** All of a document's files in one zip. A separate capability from downloading one file at a time. */
  /** The zip is streamed entry by entry from storage, so it is never held in memory whole. */
  async downloadAll(p: Principal, documentId: string): Promise<{ name: string; stream: AsyncIterable<Buffer> }> {
    const doc = await this.docs.detail(this.pool, documentId);
    if (!doc) throw notFound('Document not found');
    if (!can(p, 'files.downloadBulk', doc.siteId, factsOf(doc)) || !can(p, 'files.download', doc.siteId, factsOf(doc))) throw forbidden('Downloading all files is not allowed for your account');
    if (!(await canOpenDocument(this.pool, this.docs, p, doc))) throw forbiddenBecause('no_document_access', 'No access to this document');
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
