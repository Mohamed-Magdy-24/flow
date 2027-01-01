import { can } from '../domain/capabilities.js';
import type pg from 'pg';
import { Readable } from 'node:stream';
import type { TextExtractor, ZipReader } from './ports.js';
import { conflict, forbiddenBecause, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { resolveScopeSiteIds, scopeAllowsSite, siteScope, type Principal } from '../domain/authorization.js';
import type { ArchiveRepository, ArchiveItemRow } from '../infrastructure/repositories/archive-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { AttachmentStore, StagedFile } from '../infrastructure/storage/local-attachment-store.js';
import type { BoundedQueue } from '../infrastructure/jobs/bounded-queue.js';
import type { ConcurrencySlots } from '../infrastructure/jobs/concurrency-slots.js';
import type { UploadPolicy } from '../domain/upload-policy.js';
/** Column length limits mirrored from the archive schema (migration 018); inputs are clipped, never rejected. */
export const ARCHIVE_TITLE_MAX = 200;
export const ARCHIVE_TYPE_CODE_MAX = 40;
export const ARCHIVE_REFERENCE_MAX = 80;
export const ARCHIVE_NOTES_MAX = 2000;
export const ARCHIVE_FILE_NAME_MAX = 200;
export const ISO_DATE_LENGTH = 10;
/** Enough leading bytes to recognise a Windows, Linux or macOS program. */
export const PROGRAM_SNIFF_BYTES = 4;
export async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const c of stream) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
  return Buffer.concat(chunks);
}
/** What one file in an archive import became. */
export const ArchiveImportRowStatus = { Created: 'created', Duplicate: 'duplicate', Failed: 'failed' } as const;
export type ArchiveImportRowStatus = (typeof ArchiveImportRowStatus)[keyof typeof ArchiveImportRowStatus];
export interface ImportResult {
  created: number; duplicates: number; failed: number;
  rows: { file: string; status: ArchiveImportRowStatus; itemId?: string; error?: string }[];
}
export const MIME_BY_EXT: {[key: string]: string} = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', tif: 'image/tiff', tiff: 'image/tiff',
  txt: 'text/plain', csv: 'text/csv', doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
/** Parses a small CSV (quotes, commas, CRLF). Returns rows of cells. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x.trim() !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== '')) rows.push(row);
  return rows;
}
export interface LinkedDocument {
  documentId: string;
  number: string | null;
  summary: string;
  status: string;
  typeCode: string;
}
export interface NewArchiveItem {
  siteId: string;
  typeCode: string;
  title: string;
  referenceNo: string | null;
  docDate: string;
  notes: string | null;
}
export type ClosedDocRow = { id: string; number: string; summary: string; siteId: string; creatorId: string; doneAt: Date; typeCode: string };
/**
 * Shared dependencies and internals for the archive services. Every archive
 * service extends this; endpoints used across concerns live here too.
 */
export abstract class ArchiveCore {
  constructor(
    protected readonly pool: pg.Pool,
    protected readonly repo: ArchiveRepository,
    protected readonly audit: AuditRepository,
    protected readonly store: AttachmentStore,
    protected readonly maxBytes: number,
    protected readonly zipLimits: { maxEntries: number; maxTotalBytes: number },
    protected readonly extractor: TextExtractor,
    protected readonly zips: ZipReader,
    protected readonly indexer: BoundedQueue,
    protected readonly importSlots: ConcurrencySlots,
    protected readonly listCap: number,
    protected readonly uploads: UploadPolicy,
  ) {}
  /**
   * Schedules text extraction for a stored file on the bounded background queue, so the
   * request never waits for OCR. When the backlog is full the file stays searchable by name only.
   */
  protected indexText(fileId: string, storageKey: string, mimeType: string, fileName: string): void {
    this.indexer.enqueue(async () => {
      const ex = await this.extractor.extract(mimeType, fileName, await streamToBuffer(this.store.openStream(storageKey)));
      if (ex) await this.repo.setFileText(this.pool, fileId, ex.text, ex.source);
    });
  }
  /** Factories whose archive the account may read: visible factories that also pass archive.view. */
  protected async readableSiteIds(p: Principal): Promise<string[]> {
    const resolved = await resolveScopeSiteIds(this.pool, siteScope(p));
    const all = resolved ?? (await this.pool.query('SELECT id FROM sites')).rows.map((r) => r.id as string);
    return all.filter((id) => can(p, 'archive.view', id));
  }
  async createItem(p: Principal, input: NewArchiveItem): Promise<ArchiveItemRow> {
    if (!can(p, 'archive.upload', input.siteId) || !scopeAllowsSite(siteScope(p), input.siteId)) throw forbiddenBecause('cannot_upload_archive', 'Uploading to the archive is not allowed for your account');
    const site = await this.pool.query('SELECT id FROM sites WHERE id = $1', [input.siteId]);
    if (!site.rows[0]) throw notFound('Factory not found');
    const id = await withTransaction(this.pool, async (tx) => {
      const newId = await this.repo.insertItem(tx, { ...input, createdBy: p.id });
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'archive_item',
        entityId: newId,
        action: 'create',
        before: null,
        after: { siteId: input.siteId, typeCode: input.typeCode, title: input.title, referenceNo: input.referenceNo, docDate: input.docDate },
      });
      return newId;
    });
    return (await this.repo.findItem(this.pool, id))!;
  }

  /**
   * Keeps a staged file as a new archive file, unless identical content is already archived, in which case
   * nothing is written and the conflict is raised. Returns the new file's id.
   */
  protected async storeStaged(p: Principal, itemId: string, file: { fileName: string; mimeType: string }, staged: StagedFile): Promise<string> {
    const dupe = await this.repo.findBySha(this.pool, staged.sha256);
    if (dupe) throw conflict(`This exact file is already archived on record ${dupe.itemId}`);
    const stored = await this.store.commit(staged, `archive/${itemId}`, file.fileName);
    let id: string;
    try {
      id = await this.insertStoredFile(p, itemId, file, stored);
    } catch (err) {
      // No database row points at the file, so do not leave it on disk.
      await this.store.remove(stored.storageKey).catch(() => undefined);
      throw err;
    }
    // Content search is best effort: the upload returns now and extraction runs in the background.
    this.indexText(id, stored.storageKey, file.mimeType, file.fileName);
    return id;
  }

  protected insertStoredFile(
    p: Principal,
    itemId: string,
    file: { fileName: string; mimeType: string },
    stored: { storageKey: string; byteSize: number; sha256: string },
  ): Promise<string> {
    return withTransaction(this.pool, async (tx) => {
      const dupe = await this.repo.findBySha(tx, stored.sha256);
      if (dupe) throw conflict(`This exact file is already archived on record ${dupe.itemId}`);
      const fileId = await this.repo.insertFile(tx, {
        itemId,
        fileName: file.fileName,
        mimeType: file.mimeType,
        byteSize: stored.byteSize,
        storageKey: stored.storageKey,
        sha256: stored.sha256,
        uploadedBy: p.id,
      });
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'archive_item',
        entityId: itemId,
        action: 'upload',
        before: null,
        after: { fileId, fileName: file.fileName, byteSize: stored.byteSize, sha256: stored.sha256 },
      });
      return fileId;
    });
  }

  /** Live documents linked to a record, limited to the factories the account can see. */
  async linkedDocuments(p: Principal, itemId: string): Promise<LinkedDocument[]> {
    const vis = siteScope(p);
    const r = await this.pool.query(
      `SELECT d.id, d.number, d.summary, d.status, d.site_id, t.code AS type_code
       FROM archive_item_documents l JOIN documents d ON d.id = l.document_id JOIN document_types t ON t.id = d.doc_type_id
       WHERE l.archive_item_id = $1 ORDER BY l.created_at DESC LIMIT $2`,
      [itemId, this.listCap],
    );
    return r.rows
      .filter((x) => scopeAllowsSite(vis,x.site_id as string))
      .map((x) => ({ documentId: x.id as string, number: x.number as string | null, summary: x.summary as string, status: x.status as string, typeCode: x.type_code as string }));
  }
}
