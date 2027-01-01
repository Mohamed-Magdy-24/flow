import { NO_MATCH_ID } from '../shared/constants.js';
import { can } from '../domain/capabilities.js';
import { Readable } from 'node:stream';
import { forbidden, forbiddenBecause, invalid, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { resolveScopeSiteIds, scopeAllowsSite, siteScope, type Principal } from '../domain/authorization.js';
import type { ArchiveItemRow, ArchiveFileRow } from '../infrastructure/repositories/archive-repository.js';
import { uploadRefused } from '../domain/upload-policy.js';
import { peekHead } from '../shared/peek-stream.js';
import { ArchiveCore, PROGRAM_SNIFF_BYTES, type LinkedDocument } from './archive-core.js';

/**
 * Archive items and their files: upload, download, delete, and the search and
 * detail read models.
 */
export class ArchiveItemService extends ArchiveCore {
  async addFile(p: Principal, itemId: string, file: { fileName: string; mimeType: string; data: Readable }): Promise<ArchiveFileRow> {
    if (uploadRefused(this.uploads, { fileName: file.fileName, mimeType: file.mimeType })) throw invalid('This file type is not allowed');
    const item = await this.repo.findItem(this.pool, itemId);
    if (!item) throw notFound('Archive record not found');
    if (!can(p, 'archive.upload', item.siteId) || !scopeAllowsSite(siteScope(p), item.siteId)) throw forbiddenBecause('cannot_upload_archive', 'Uploading to the archive is not allowed for your account');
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

  async search(
    p: Principal,
    f: { q?: string; typeCode?: string; siteId?: string; year?: number; month?: number; day?: number; dateFrom?: string; dateTo?: string; createdFrom?: string; createdTo?: string; creatorId?: string; mine?: boolean; whose?: 'mine' | 'department'; hasFiles?: boolean; sort?: 'docDate' | 'created' | 'title'; limit: number; offset: number; totalCap: number },
  ): Promise<{ items: ArchiveItemRow[]; total: number; totalCapped: boolean }> {
    const siteIds = await this.readableSiteIds(p);
    if (siteIds.length === 0) return { items: [], total: 0, totalCapped: false };
    if (f.siteId && !siteIds.includes(f.siteId)) return { items: [], total: 0, totalCapped: false };
    let linkedSiteIds: string[] | undefined;
    if (f.q && can(p, 'archive.crossSearch')) {
      const resolved = await resolveScopeSiteIds(this.pool, siteScope(p));
      linkedSiteIds = resolved ?? (await this.pool.query('SELECT id FROM sites')).rows.map((r) => r.id as string);
    }
    const { mine, whose, ...rest } = f;
    // "Mine" and "my department's" narrow the same list. A person with no department has no department
    // list to show, so it is empty rather than everything.
    const mineOnly = mine || whose === 'mine';
    const department = whose === 'department';
    return this.repo.search(this.pool, {
      ...rest,
      ...(mineOnly ? { creatorId: p.id } : {}),
      ...(department ? { creatorDepartmentId: p.departmentId ?? NO_MATCH_ID } : {}),
      siteIds,
      ...(linkedSiteIds ? { linkedSiteIds } : {}),
    });
  }

  async detail(p: Principal, id: string): Promise<{ item: ArchiveItemRow; files: ArchiveFileRow[]; links: LinkedDocument[] }> {
    const item = await this.repo.findItem(this.pool, id);
    if (!item) throw notFound('Archive record not found');
    if (!can(p, 'archive.view', item.siteId) || !(await this.readableSiteIds(p)).includes(item.siteId)) {
      throw forbidden('No access to this archive record');
    }
    return { item, files: await this.repo.filesOfItem(this.pool, id), links: await this.linkedDocuments(p, id) };
  }

  async openDownload(p: Principal, fileId: string): Promise<{ row: ArchiveFileRow; stream: Readable }> {
    const row = await this.repo.findFile(this.pool, fileId);
    if (!row) throw notFound('File not found');
    if (!can(p, 'archive.view', row.itemSiteId) || !(await this.readableSiteIds(p)).includes(row.itemSiteId)) {
      throw forbidden('No access to this archive record');
    }
    if (!can(p, 'files.download', row.itemSiteId) || !can(p, 'archive.download', row.itemSiteId)) throw forbiddenBecause('cannot_download_archive', 'Downloading files is not allowed for your account');
    return { row, stream: this.store.openStream(row.storageKey) };
  }

  async remove(p: Principal, id: string): Promise<void> {
    const item = await this.repo.findItem(this.pool, id);
    if (!item) throw notFound('Archive record not found');
    if (!can(p, 'archive.delete', item.siteId) || !scopeAllowsSite(siteScope(p), item.siteId)) throw forbiddenBecause('cannot_delete_archive', 'Deleting archive records is not allowed for your account');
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
