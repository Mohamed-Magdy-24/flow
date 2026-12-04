import { can } from '../domain/capabilities.js';
import type pg from 'pg';
import type { Readable } from 'node:stream';
import { conflict, forbidden, invalid, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { visibleSiteIds, type Principal } from '../domain/authorization.js';
import type { ArchiveRepository, ArchiveItemRow, ArchiveFileRow } from '../infrastructure/repositories/archive-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { AttachmentStore } from '../infrastructure/storage/local-attachment-store.js';

const BLOCKED_TYPES = new Set(['application/x-msdownload', 'application/x-executable', 'application/x-dosexec']);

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
export class ArchiveService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly repo: ArchiveRepository,
    private readonly audit: AuditRepository,
    private readonly store: AttachmentStore,
    private readonly maxBytes: number,
  ) {}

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
    if (BLOCKED_TYPES.has(file.mimeType)) throw invalid('This file type is not allowed');
    const item = await this.repo.findItem(this.pool, itemId);
    if (!item) throw notFound('Archive record not found');
    if (!can(p, 'archive.upload', item.siteId)) throw forbidden('Uploading to the archive is not allowed for your account');
    const stored = await this.store.put(`archive/${itemId}`, file.fileName, file.data);
    if (stored.byteSize > this.maxBytes) throw invalid('File exceeds the size limit');
    return withTransaction(this.pool, async (tx) => {
      const dupe = await this.repo.findBySha(tx, stored.sha256);
      if (dupe) throw conflict(`This exact file is already archived on record ${dupe.itemId}`);
      const id = await this.repo.insertFile(tx, {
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
        after: { fileId: id, fileName: file.fileName, byteSize: stored.byteSize, sha256: stored.sha256 },
      });
      return (await this.repo.filesOfItem(tx, itemId)).find((f) => f.id === id)!;
    });
  }

  async search(
    p: Principal,
    f: { q?: string; typeCode?: string; siteId?: string; year?: number; month?: number; day?: number; limit: number; offset: number },
  ): Promise<{ items: ArchiveItemRow[]; total: number }> {
    const siteIds = await this.readableSiteIds(p);
    if (siteIds.length === 0) return { items: [], total: 0 };
    if (f.siteId && !siteIds.includes(f.siteId)) return { items: [], total: 0 };
    return this.repo.search(this.pool, { ...f, siteIds });
  }

  async detail(p: Principal, id: string): Promise<{ item: ArchiveItemRow; files: ArchiveFileRow[] }> {
    const item = await this.repo.findItem(this.pool, id);
    if (!item) throw notFound('Archive record not found');
    if (!can(p, 'archive.view', item.siteId) || !(await this.readableSiteIds(p)).includes(item.siteId)) {
      throw forbidden('No access to this archive record');
    }
    return { item, files: await this.repo.filesOfItem(this.pool, id) };
  }

  async openDownload(p: Principal, fileId: string): Promise<{ row: ArchiveFileRow; stream: Readable }> {
    const row = await this.repo.findFile(this.pool, fileId);
    if (!row) throw notFound('File not found');
    if (!can(p, 'archive.view', row.itemSiteId) || !(await this.readableSiteIds(p)).includes(row.itemSiteId)) {
      throw forbidden('No access to this archive record');
    }
    if (!can(p, 'files.download', row.itemSiteId)) throw forbidden('Downloading files is not allowed for your account');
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
