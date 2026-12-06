import { AppError } from '../shared/errors.js';
import { can } from '../domain/capabilities.js';
import type pg from 'pg';
import { Readable } from 'node:stream';
import { ZipError, type TextExtractor, type ZipArchive, type ZipReader } from './ports.js';
import { conflict, forbidden, invalid, notFound, tooBusy } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { visibleSiteIds, type Principal } from '../domain/authorization.js';
import type { ArchiveRepository, ArchiveItemRow, ArchiveFileRow } from '../infrastructure/repositories/archive-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { AttachmentStore, StagedFile } from '../infrastructure/storage/local-attachment-store.js';
import type { BoundedQueue } from '../infrastructure/jobs/bounded-queue.js';
import type { ConcurrencySlots } from '../infrastructure/jobs/concurrency-slots.js';
import { extensionOf, uploadRefused, type UploadPolicy } from '../domain/upload-policy.js';
import { peekHead } from '../shared/peek-stream.js';

/** Column length limits mirrored from the archive schema (migration 018); inputs are clipped, never rejected. */
const ARCHIVE_TITLE_MAX = 200;
const ARCHIVE_TYPE_CODE_MAX = 40;
const ARCHIVE_REFERENCE_MAX = 80;
const ARCHIVE_NOTES_MAX = 2000;
const ARCHIVE_FILE_NAME_MAX = 200;
const ISO_DATE_LENGTH = 10;

async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const c of stream) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
  return Buffer.concat(chunks);
}

export interface ImportResult {
  created: number;
  duplicates: number;
  failed: number;
  rows: { file: string; status: 'created' | 'duplicate' | 'failed'; itemId?: string; error?: string }[];
}

const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', tif: 'image/tiff', tiff: 'image/tiff',
  txt: 'text/plain', csv: 'text/csv', doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

/** Parses a small CSV (quotes, commas, CRLF). Returns rows of cells. */
function parseCsv(text: string): string[][] {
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

/**
 * The archive: legacy files uploaded as searchable records, outside the approval
 * workflow. Access is per factory through the archive.* capabilities, on top of
 * the factories the account can see.
 */
type ClosedDocRow = { id: string; number: string; summary: string; siteId: string; creatorId: string; doneAt: Date; typeCode: string };

/** Enough leading bytes to recognise a Windows, Linux or macOS program. */
const PROGRAM_SNIFF_BYTES = 4;

export class ArchiveService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly repo: ArchiveRepository,
    private readonly audit: AuditRepository,
    private readonly store: AttachmentStore,
    private readonly maxBytes: number,
    private readonly zipLimits: { maxEntries: number; maxTotalBytes: number },
    private readonly extractor: TextExtractor,
    private readonly zips: ZipReader,
    private readonly indexer: BoundedQueue,
    private readonly importSlots: ConcurrencySlots,
    private readonly listCap: number,
    private readonly uploads: UploadPolicy,
  ) {}

  /**
   * Schedules text extraction for a stored file on the bounded background queue, so the
   * request never waits for OCR. When the backlog is full the file stays searchable by name only.
   */
  private indexText(fileId: string, storageKey: string, mimeType: string, fileName: string): void {
    this.indexer.enqueue(async () => {
      const ex = await this.extractor.extract(mimeType, fileName, await streamToBuffer(this.store.openStream(storageKey)));
      if (ex) await this.repo.setFileText(this.pool, fileId, ex.text, ex.source);
    });
  }

  /** Factories whose archive the account may read: visible factories that also pass archive.view. */
  private async readableSiteIds(p: Principal): Promise<string[]> {
    const vis = visibleSiteIds(p);
    const all = vis === 'all' ? (await this.pool.query('SELECT id FROM sites')).rows.map((r) => r.id as string) : [...vis];
    return all.filter((id) => can(p, 'archive.view', id));
  }

  async createItem(p: Principal, input: NewArchiveItem): Promise<ArchiveItemRow> {
    if (!can(p, 'archive.upload', input.siteId)) throw forbidden('Uploading to the archive is not allowed for your account');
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

  async addFile(p: Principal, itemId: string, file: { fileName: string; mimeType: string; data: Readable }): Promise<ArchiveFileRow> {
    if (uploadRefused(this.uploads, { fileName: file.fileName, mimeType: file.mimeType })) throw invalid('This file type is not allowed');
    const item = await this.repo.findItem(this.pool, itemId);
    if (!item) throw notFound('Archive record not found');
    if (!can(p, 'archive.upload', item.siteId)) throw forbidden('Uploading to the archive is not allowed for your account');
    const { head, stream } = await peekHead(file.data, PROGRAM_SNIFF_BYTES);
    if (uploadRefused(this.uploads, { fileName: file.fileName, mimeType: file.mimeType, head })) throw invalid('This file type is not allowed');
    // Staged first so the content can be checked for an existing copy before anything is kept.
    const staged = await this.store.stage(stream, this.maxBytes);
    try {
      const id = await this.storeStaged(p, itemId, file, staged);
      return (await this.repo.filesOfItem(this.pool, itemId)).find((f) => f.id === id)!;
    } finally {
      await this.store.discard(staged);
    }
  }

  /**
   * Keeps a staged file as a new archive file, unless identical content is already archived, in which case
   * nothing is written and the conflict is raised. Returns the new file's id.
   */
  private async storeStaged(p: Principal, itemId: string, file: { fileName: string; mimeType: string }, staged: StagedFile): Promise<string> {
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

  private insertStoredFile(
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

  async search(
    p: Principal,
    f: { q?: string; typeCode?: string; siteId?: string; year?: number; month?: number; day?: number; limit: number; offset: number; totalCap: number },
  ): Promise<{ items: ArchiveItemRow[]; total: number; totalCapped: boolean }> {
    const siteIds = await this.readableSiteIds(p);
    if (siteIds.length === 0) return { items: [], total: 0, totalCapped: false };
    if (f.siteId && !siteIds.includes(f.siteId)) return { items: [], total: 0, totalCapped: false };
    let linkedSiteIds: string[] | undefined;
    if (f.q && can(p, 'archive.crossSearch')) {
      const vis = visibleSiteIds(p);
      linkedSiteIds = vis === 'all' ? (await this.pool.query('SELECT id FROM sites')).rows.map((r) => r.id as string) : [...vis];
    }
    return this.repo.search(this.pool, { ...f, siteIds, ...(linkedSiteIds ? { linkedSiteIds } : {}) });
  }

  async detail(p: Principal, id: string): Promise<{ item: ArchiveItemRow; files: ArchiveFileRow[]; links: LinkedDocument[] }> {
    const item = await this.repo.findItem(this.pool, id);
    if (!item) throw notFound('Archive record not found');
    if (!can(p, 'archive.view', item.siteId) || !(await this.readableSiteIds(p)).includes(item.siteId)) {
      throw forbidden('No access to this archive record');
    }
    return { item, files: await this.repo.filesOfItem(this.pool, id), links: await this.linkedDocuments(p, id) };
  }

  /**
   * Bulk import: a zip of old files becomes one archive record per file. An optional
   * manifest.csv (columns: file,title,reference,date,type,notes) sets the details per file;
   * without it the file name is the title and the given date and type apply. Identical
   * content already archived is skipped as a duplicate, never imported twice.
   */
  async importZip(p: Principal, input: { siteId: string; typeCode: string; docDate: string; zip: Readable; zipMaxBytes: number }): Promise<ImportResult> {
    // Refused requests drain the upload, so the connection is not left waiting on an unread body.
    if (!can(p, 'archive.upload', input.siteId)) {
      input.zip.resume();
      throw forbidden('Uploading to the archive is not allowed for your account');
    }
    const site = await this.pool.query('SELECT id FROM sites WHERE id = $1', [input.siteId]);
    if (!site.rows[0]) {
      input.zip.resume();
      throw notFound('Factory not found');
    }
    // Each import works on a copy of the zip on disk, so only a few may run at once per server.
    const release = this.importSlots.tryAcquire();
    if (!release) {
      input.zip.resume();
      throw tooBusy('Other imports are running. Try again in a few minutes.');
    }
    try {
      // The upload is streamed to a temp file with the size limit enforced while it arrives; the file is always removed afterwards.
      const staged = await this.store.stage(input.zip, input.zipMaxBytes, `The zip exceeds the ${Math.round(input.zipMaxBytes / (1024 * 1024))} MB limit`);
      try {
        const archive = await this.openArchive(staged.path);
        return await this.runImport(p, input, archive);
      } finally {
        await this.store.discard(staged);
      }
    } finally {
      release();
    }
  }

  /** Opens the zip on disk and checks every entry against the limits before anything is imported. */
  private async openArchive(file: string): Promise<ZipArchive> {
    try {
      const archive = await this.zips.open(file, { maxEntries: this.zipLimits.maxEntries, maxEntryBytes: this.maxBytes, maxTotalBytes: this.zipLimits.maxTotalBytes });
      await archive.verify();
      return archive;
    } catch (e) {
      if (e instanceof ZipError) throw invalid(e.message);
      throw e;
    }
  }

  private async runImport(p: Principal, input: { siteId: string; typeCode: string; docDate: string }, archive: ZipArchive): Promise<ImportResult> {
    const base = (n: string) => n.split('/').pop() ?? n;
    const files = archive.entries.filter((e) => !e.name.startsWith('__MACOSX/') && !base(e.name).startsWith('.') && base(e.name).toLowerCase() !== 'manifest.csv');
    const manifestEntry = archive.entries.find((e) => base(e.name).toLowerCase() === 'manifest.csv');
    const manifest = new Map<string, Record<string, string>>();
    if (manifestEntry) {
      const rows = parseCsv((await streamToBuffer(await archive.open(manifestEntry))).toString('utf8').replace(/^\uFEFF/, ''));
      const head = (rows[0] ?? []).map((h) => h.trim().toLowerCase());
      for (const r of rows.slice(1)) {
        const rec: Record<string, string> = {};
        head.forEach((h, i) => { rec[h] = (r[i] ?? '').trim(); });
        if (rec.file) manifest.set(rec.file.toLowerCase(), rec);
      }
    }
    const result: ImportResult = { created: 0, duplicates: 0, failed: 0, rows: [] };
    for (const e of files) {
      const name = base(e.name);
      const meta = manifest.get(e.name.toLowerCase()) ?? manifest.get(name.toLowerCase()) ?? {};
      let createdItemId: string | null = null;
      let source: Readable | null = null;
      let staged: StagedFile | null = null;
      try {
        const ext = extensionOf(name);
        const mime = MIME_BY_EXT[ext] ?? 'application/octet-stream';
        source = await archive.open(e);
        const peeked = await peekHead(source, PROGRAM_SNIFF_BYTES);
        if (uploadRefused(this.uploads, { fileName: name, mimeType: mime, head: peeked.head })) throw invalid('This file type is not allowed');
        staged = await this.store.stage(peeked.stream, this.maxBytes);
        if (await this.repo.findBySha(this.pool, staged.sha256)) {
          result.duplicates += 1;
          result.rows.push({ file: e.name, status: 'duplicate' });
          continue;
        }
        const date = meta.date || input.docDate;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw invalid(`Bad date "${date}", use YYYY-MM-DD`);
        const title = (meta.title || name.replace(/\.[^.]+$/, '')).slice(0, ARCHIVE_TITLE_MAX);
        const item = await this.createItem(p, {
          siteId: input.siteId,
          typeCode: (meta.type || input.typeCode).slice(0, ARCHIVE_TYPE_CODE_MAX),
          title,
          referenceNo: meta.reference ? meta.reference.slice(0, ARCHIVE_REFERENCE_MAX) : null,
          docDate: date,
          notes: meta.notes ? meta.notes.slice(0, ARCHIVE_NOTES_MAX) : null,
        });
        createdItemId = item.id;
        await this.storeStaged(p, item.id, { fileName: name.slice(0, ARCHIVE_FILE_NAME_MAX), mimeType: mime }, staged);
        createdItemId = null;
        result.created += 1;
        result.rows.push({ file: e.name, status: 'created', itemId: item.id });
      } catch (err) {
        // A record left without its file would be an empty entry in the archive, so remove it.
        if (createdItemId) await this.repo.softDelete(this.pool, createdItemId, p.id).catch(() => undefined);
        result.failed += 1;
        result.rows.push({ file: e.name, status: 'failed', error: importFailureMessage(err) });
      } finally {
        if (staged) await this.store.discard(staged);
        source?.destroy();
      }
    }
    return result;
  }

  /** The rule: how many days after a document closes it is filed into the archive automatically. */
  async getPolicy(p: Principal): Promise<{ autoArchiveDays: number }> {
    if (!can(p, 'archive.view')) throw forbidden('The archive is not available for your account');
    return { autoArchiveDays: await this.policyDays() };
  }

  /** Only the CFO and GM may change the rule. */
  async setPolicy(p: Principal, days: number): Promise<{ autoArchiveDays: number }> {
    if (!can(p, 'archive.manage')) throw forbidden('Changing the archive rule is not allowed for your account');
    const before = await this.policyDays();
    await withTransaction(this.pool, async (tx) => {
      await tx.query('UPDATE archive_policy SET auto_archive_days = $1, updated_by = $2, updated_at = now() WHERE id = 1', [days, p.id]);
      await this.audit.append(tx, { actorId: p.id, entity: 'archive_policy', entityId: null, action: 'update', before: { autoArchiveDays: before }, after: { autoArchiveDays: days } });
    });
    return { autoArchiveDays: days };
  }

  /** Files one approved or paid document now (CFO and GM). Filing it again returns the record already there. */
  async fileNow(p: Principal, documentId: string): Promise<{ itemId: string; filed: boolean }> {
    if (!can(p, 'archive.manage')) throw forbidden('Archiving documents is not allowed for your account');
    const row = await this.pool.query(
      `SELECT d.id, d.number, d.summary, d.site_id AS "siteId", d.creator_id AS "creatorId", d.updated_at AS "doneAt", d.status, t.code AS "typeCode"
       FROM documents d JOIN document_types t ON t.id = d.doc_type_id WHERE d.id = $1`,
      [documentId],
    );
    const d = row.rows[0] as (ClosedDocRow & { status: string }) | undefined;
    if (!d) throw notFound('Document not found');
    if (!['APPROVED', 'PAID'].includes(d.status) || !d.number) throw conflict('Only approved or paid documents can be archived');
    const existing = await this.pool.query('SELECT id FROM archive_items WHERE source_document_id = $1', [documentId]);
    if (existing.rows[0]) return { itemId: existing.rows[0].id as string, filed: false };
    const itemId = await this.fileDocument(d);
    if (!itemId) {
      const again = await this.pool.query('SELECT id FROM archive_items WHERE source_document_id = $1', [documentId]);
      return { itemId: again.rows[0].id as string, filed: false };
    }
    return { itemId, filed: true };
  }

  private async policyDays(): Promise<number> {
    const r = await this.pool.query('SELECT auto_archive_days AS days FROM archive_policy WHERE id = 1');
    return (r.rows[0]?.days as number | undefined) ?? 30;
  }

  /**
   * Files approved documents that closed at least the configured number of days ago and are not archived yet:
   * one archive record per document (unique on the source document, so repeating is harmless), the document's
   * attachments copied in, and the record linked back to the live document. Runs as the system.
   * Returns how many documents were filed.
   */
  async autoFileCompleted(limit: number): Promise<number> {
    const todo = await this.pool.query(
      `SELECT d.id, d.number, d.summary, d.site_id AS "siteId", d.creator_id AS "creatorId", d.updated_at AS "doneAt", t.code AS "typeCode"
       FROM documents d JOIN document_types t ON t.id = d.doc_type_id
       WHERE d.status IN ('APPROVED', 'PAID') AND d.number IS NOT NULL
         AND d.closed_at <= now() - make_interval(days => (SELECT auto_archive_days FROM archive_policy WHERE id = 1))
         AND NOT EXISTS (SELECT 1 FROM archive_items a WHERE a.source_document_id = d.id)
       ORDER BY d.closed_at LIMIT $1`,
      [limit],
    );
    let filed = 0;
    for (const d of todo.rows as ClosedDocRow[]) {
      if (await this.fileDocument(d)) filed += 1;
    }
    return filed;
  }

  /** Files one closed document: the record, its link, its attachments. Null when it was already filed. */
  private async fileDocument(d: ClosedDocRow): Promise<string | null> {
    const itemId = await withTransaction(this.pool, async (tx) => {
      const ins = await tx.query(
        `INSERT INTO archive_items (site_id, type_code, title, reference_no, doc_date, notes, created_by, source_document_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT DO NOTHING RETURNING id`,
        [d.siteId, d.typeCode, `${d.number} · ${d.summary}`.slice(0, ARCHIVE_TITLE_MAX), d.number, d.doneAt.toISOString().slice(0, ISO_DATE_LENGTH), null, d.creatorId, d.id],
      );
      const id = ins.rows[0]?.id as string | undefined;
      if (!id) return null;
      await tx.query('INSERT INTO archive_item_documents (archive_item_id, document_id, linked_by) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [id, d.id, d.creatorId]);
      await this.audit.append(tx, { actorId: null, entity: 'archive_item', entityId: id, action: 'auto_archive', before: null, after: { documentId: d.id, number: d.number } });
      return id;
    });
    if (!itemId) return null;
    const atts = await this.pool.query('SELECT file_name, mime_type, storage_key, uploaded_by FROM attachments WHERE document_id = $1 ORDER BY created_at', [d.id]);
    for (const a of atts.rows as { file_name: string; mime_type: string; storage_key: string; uploaded_by: string }[]) {
      try {
        const stored = await this.store.put(`archive/${itemId}`, a.file_name, this.store.openStream(a.storage_key));
        const fileId = await this.repo.insertFile(this.pool, { itemId, fileName: a.file_name.slice(0, ARCHIVE_FILE_NAME_MAX), mimeType: a.mime_type, byteSize: stored.byteSize, storageKey: stored.storageKey, sha256: stored.sha256, uploadedBy: a.uploaded_by });
        this.indexText(fileId, stored.storageKey, a.mime_type, a.file_name);
      } catch {
        /* a missing source file must not stop the record; it stays filed without that file */
      }
    }
    return itemId;
  }

  /** Live documents linked to a record, limited to the factories the account can see. */
  async linkedDocuments(p: Principal, itemId: string): Promise<LinkedDocument[]> {
    const vis = visibleSiteIds(p);
    const r = await this.pool.query(
      `SELECT d.id, d.number, d.summary, d.status, d.site_id, t.code AS type_code
       FROM archive_item_documents l JOIN documents d ON d.id = l.document_id JOIN document_types t ON t.id = d.doc_type_id
       WHERE l.archive_item_id = $1 ORDER BY l.created_at DESC LIMIT $2`,
      [itemId, this.listCap],
    );
    return r.rows
      .filter((x) => vis === 'all' || vis.includes(x.site_id as string))
      .map((x) => ({ documentId: x.id as string, number: x.number as string | null, summary: x.summary as string, status: x.status as string, typeCode: x.type_code as string }));
  }

  /** Archive records linked to a document, limited to the factories whose archive the account may read. */
  async linkedItems(p: Principal, documentId: string): Promise<{ id: string; title: string; referenceNo: string | null; docDate: string; typeCode: string }[]> {
    const readable = await this.readableSiteIds(p);
    if (readable.length === 0) return [];
    const r = await this.pool.query(
      `SELECT a.id, a.title, a.reference_no, a.doc_date::text AS doc_date, a.type_code
       FROM archive_item_documents l JOIN archive_items a ON a.id = l.archive_item_id
       WHERE l.document_id = $1 AND a.deleted_at IS NULL AND a.site_id = ANY($2::uuid[]) ORDER BY a.doc_date DESC`,
      [documentId, readable],
    );
    return r.rows.map((x) => ({ id: x.id as string, title: x.title as string, referenceNo: (x.reference_no as string | null) ?? null, docDate: x.doc_date as string, typeCode: x.type_code as string }));
  }

  async linkDocument(p: Principal, itemId: string, documentNumber: string): Promise<LinkedDocument[]> {
    const item = await this.repo.findItem(this.pool, itemId);
    if (!item) throw notFound('Archive record not found');
    if (!can(p, 'archive.upload', item.siteId) || !(await this.readableSiteIds(p)).includes(item.siteId)) {
      throw forbidden('Linking archive records is not allowed for your account');
    }
    const doc = await this.pool.query('SELECT id, site_id FROM documents WHERE number = $1', [documentNumber.trim()]);
    const row = doc.rows[0] as { id: string; site_id: string } | undefined;
    const vis = visibleSiteIds(p);
    // An unknown number and one the account cannot see look the same.
    if (!row || !(vis === 'all' || vis.includes(row.site_id))) throw notFound('Document not found');
    await withTransaction(this.pool, async (tx) => {
      const ins = await tx.query(
        'INSERT INTO archive_item_documents (archive_item_id, document_id, linked_by) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
        [itemId, row.id, p.id],
      );
      if (ins.rowCount === 0) throw conflict('Already linked');
      await this.audit.append(tx, { actorId: p.id, entity: 'archive_item', entityId: itemId, action: 'link', before: null, after: { documentNumber: documentNumber.trim() } });
    });
    return this.linkedDocuments(p, itemId);
  }

  async unlinkDocument(p: Principal, itemId: string, documentId: string): Promise<void> {
    const item = await this.repo.findItem(this.pool, itemId);
    if (!item) throw notFound('Archive record not found');
    if (!can(p, 'archive.upload', item.siteId) || !(await this.readableSiteIds(p)).includes(item.siteId)) {
      throw forbidden('Linking archive records is not allowed for your account');
    }
    await withTransaction(this.pool, async (tx) => {
      const del = await tx.query('DELETE FROM archive_item_documents WHERE archive_item_id = $1 AND document_id = $2', [itemId, documentId]);
      if (del.rowCount === 0) throw notFound('Link not found');
      await this.audit.append(tx, { actorId: p.id, entity: 'archive_item', entityId: itemId, action: 'unlink', before: { documentId }, after: null });
    });
  }

  async openDownload(p: Principal, fileId: string): Promise<{ row: ArchiveFileRow; stream: Readable }> {
    const row = await this.repo.findFile(this.pool, fileId);
    if (!row) throw notFound('File not found');
    if (!can(p, 'archive.view', row.itemSiteId) || !(await this.readableSiteIds(p)).includes(row.itemSiteId)) {
      throw forbidden('No access to this archive record');
    }
    if (!can(p, 'files.download', row.itemSiteId) || !can(p, 'archive.download', row.itemSiteId)) throw forbidden('Downloading files is not allowed for your account');
    return { row, stream: this.store.openStream(row.storageKey) };
  }

  async remove(p: Principal, id: string): Promise<void> {
    const item = await this.repo.findItem(this.pool, id);
    if (!item) throw notFound('Archive record not found');
    if (!can(p, 'archive.delete', item.siteId)) throw forbidden('Deleting archive records is not allowed for your account');
    await withTransaction(this.pool, async (tx) => {
      await this.repo.softDelete(tx, id, p.id);
      await this.audit.append(tx, {
        actorId: p.id,
        entity: 'archive_item',
        entityId: id,
        action: 'delete',
        before: { title: item.title, typeCode: item.typeCode, docDate: item.docDate },
        after: null,
      });
    });
  }
}

/** The message shown for a file that could not be imported: our own validation messages only. Anything else stays generic. */
export function importFailureMessage(err: unknown): string {
  return err instanceof AppError ? err.message : 'Failed';
}
