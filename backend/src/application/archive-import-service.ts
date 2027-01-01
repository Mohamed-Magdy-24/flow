import { AppError, forbiddenBecause } from '../shared/errors.js';
import { can } from '../domain/capabilities.js';
import { Readable } from 'node:stream';
import { ZipError, type ZipArchive } from './ports.js';
import { invalid, notFound, tooBusy } from '../shared/errors.js';
import { scopeAllowsSite, siteScope, type Principal } from '../domain/authorization.js';
import type { StagedFile } from '../infrastructure/storage/local-attachment-store.js';
import { extensionOf, uploadRefused } from '../domain/upload-policy.js';
import { peekHead } from '../shared/peek-stream.js';
import {
  ArchiveCore,
  ArchiveImportRowStatus,
  ARCHIVE_FILE_NAME_MAX,
  ARCHIVE_NOTES_MAX,
  ARCHIVE_REFERENCE_MAX,
  ARCHIVE_TITLE_MAX,
  ARCHIVE_TYPE_CODE_MAX,
  MIME_BY_EXT,
  PROGRAM_SNIFF_BYTES,
  parseCsv,
  streamToBuffer,
  type ImportResult,
} from './archive-core.js';

/**
 * Bulk import: a zip of old files becomes one archive record per file. An optional
 * manifest.csv (columns: file,title,reference,date,type,notes) sets the details per file;
 * without it the file name is the title and the given date and type apply. Identical
 * content already archived is skipped as a duplicate, never imported twice.
 */
export class ArchiveImportService extends ArchiveCore {
  async importZip(p: Principal, input: { siteId: string; typeCode: string; docDate: string; zip: Readable; zipMaxBytes: number }): Promise<ImportResult> {
    // Refused requests drain the upload, so the connection is not left waiting on an unread body.
    if (!can(p, 'archive.upload', input.siteId) || !scopeAllowsSite(siteScope(p), input.siteId)) {
      input.zip.resume();
      throw forbiddenBecause('cannot_upload_archive', 'Uploading to the archive is not allowed for your account');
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
    const manifest = new Map<string, {[key: string]: string}>();
    if (manifestEntry) {
      const rows = parseCsv((await streamToBuffer(await archive.open(manifestEntry))).toString('utf8').replace(/^\uFEFF/, ''));
      const head = (rows[0] ?? []).map((h) => h.trim().toLowerCase());
      for (const r of rows.slice(1)) {
        const rec: {[key: string]: string} = {};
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
          result.rows.push({ file: e.name, status: ArchiveImportRowStatus.Duplicate });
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
        result.rows.push({ file: e.name, status: ArchiveImportRowStatus.Created, itemId: item.id });
      } catch (err) {
        // A record left without its file would be an empty entry in the archive, so remove it.
        if (createdItemId) await this.repo.softDelete(this.pool, createdItemId, p.id).catch(() => undefined);
        result.failed += 1;
        result.rows.push({ file: e.name, status: ArchiveImportRowStatus.Failed, error: importFailureMessage(err) });
      } finally {
        if (staged) await this.store.discard(staged);
        source?.destroy();
      }
    }
    return result;
  }
}

/** The message shown for a file that could not be imported: our own validation messages only. Anything else stays generic. */
export function importFailureMessage(err: unknown): string {
  return err instanceof AppError ? err.message : 'Failed';
}
