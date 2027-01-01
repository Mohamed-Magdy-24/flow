import type pg from 'pg';
import { Readable } from 'node:stream';
import type { TextExtractor, ZipReader } from './ports.js';
import type { Principal } from '../domain/authorization.js';
import type { ArchiveRepository, ArchiveItemRow, ArchiveFileRow } from '../infrastructure/repositories/archive-repository.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { AttachmentStore } from '../infrastructure/storage/local-attachment-store.js';
import type { BoundedQueue } from '../infrastructure/jobs/bounded-queue.js';
import type { ConcurrencySlots } from '../infrastructure/jobs/concurrency-slots.js';
import type { UploadPolicy } from '../domain/upload-policy.js';
import type { ImportResult, LinkedDocument, NewArchiveItem } from './archive-core.js';
import { ArchiveItemService } from './archive-item-service.js';
import { ArchiveImportService } from './archive-import-service.js';
import { ArchivePolicyService } from './archive-policy-service.js';
import { ArchiveLinkService } from './archive-link-service.js';

export type { ImportResult, LinkedDocument, NewArchiveItem } from './archive-core.js';
export { importFailureMessage } from './archive-import-service.js';

/**
 * The archive: legacy files uploaded as searchable records, outside the approval
 * workflow. Access is per factory through the archive.* capabilities, on top of
 * the factories the account can see.
 *
 * Entry point only: the work lives in the focused services this delegates to
 * (items, import, policy, links). The public surface is unchanged.
 */
export class ArchiveService {
  private readonly items: ArchiveItemService;
  private readonly imports: ArchiveImportService;
  private readonly policy: ArchivePolicyService;
  private readonly links: ArchiveLinkService;

  constructor(
    pool: pg.Pool,
    repo: ArchiveRepository,
    audit: AuditRepository,
    store: AttachmentStore,
    maxBytes: number,
    zipLimits: { maxEntries: number; maxTotalBytes: number },
    extractor: TextExtractor,
    zips: ZipReader,
    indexer: BoundedQueue,
    importSlots: ConcurrencySlots,
    listCap: number,
    uploads: UploadPolicy,
  ) {
    this.items = new ArchiveItemService(pool, repo, audit, store, maxBytes, zipLimits, extractor, zips, indexer, importSlots, listCap, uploads);
    this.imports = new ArchiveImportService(pool, repo, audit, store, maxBytes, zipLimits, extractor, zips, indexer, importSlots, listCap, uploads);
    this.policy = new ArchivePolicyService(pool, repo, audit, store, maxBytes, zipLimits, extractor, zips, indexer, importSlots, listCap, uploads);
    this.links = new ArchiveLinkService(pool, repo, audit, store, maxBytes, zipLimits, extractor, zips, indexer, importSlots, listCap, uploads);
  }

  createItem(p: Principal, input: NewArchiveItem): Promise<ArchiveItemRow> {
    return this.items.createItem(p, input);
  }

  addFile(p: Principal, itemId: string, file: { fileName: string; mimeType: string; data: Readable }): Promise<ArchiveFileRow> {
    return this.items.addFile(p, itemId, file);
  }

  search(
    p: Principal,
    f: { q?: string; typeCode?: string; siteId?: string; year?: number; month?: number; day?: number; dateFrom?: string; dateTo?: string; createdFrom?: string; createdTo?: string; creatorId?: string; mine?: boolean; whose?: 'mine' | 'department'; hasFiles?: boolean; sort?: 'docDate' | 'created' | 'title'; limit: number; offset: number; totalCap: number },
  ): Promise<{ items: ArchiveItemRow[]; total: number; totalCapped: boolean }> {
    return this.items.search(p, f);
  }

  detail(p: Principal, id: string): Promise<{ item: ArchiveItemRow; files: ArchiveFileRow[]; links: LinkedDocument[] }> {
    return this.items.detail(p, id);
  }

  openDownload(p: Principal, fileId: string): Promise<{ row: ArchiveFileRow; stream: Readable }> {
    return this.items.openDownload(p, fileId);
  }

  remove(p: Principal, id: string): Promise<void> {
    return this.items.remove(p, id);
  }

  importZip(p: Principal, input: { siteId: string; typeCode: string; docDate: string; zip: Readable; zipMaxBytes: number }): Promise<ImportResult> {
    return this.imports.importZip(p, input);
  }

  getPolicy(p: Principal): Promise<{ autoArchiveDays: number }> {
    return this.policy.getPolicy(p);
  }

  setPolicy(p: Principal, days: number): Promise<{ autoArchiveDays: number }> {
    return this.policy.setPolicy(p, days);
  }

  fileNow(p: Principal, documentId: string): Promise<{ itemId: string; filed: boolean }> {
    return this.policy.fileNow(p, documentId);
  }

  autoFileCompleted(limit: number): Promise<number> {
    return this.policy.autoFileCompleted(limit);
  }

  linkedDocuments(p: Principal, itemId: string): Promise<LinkedDocument[]> {
    return this.links.linkedDocuments(p, itemId);
  }

  linkedItems(p: Principal, documentId: string): Promise<{ id: string; title: string; referenceNo: string | null; docDate: string; typeCode: string }[]> {
    return this.links.linkedItems(p, documentId);
  }

  linkDocument(p: Principal, itemId: string, documentNumber: string): Promise<LinkedDocument[]> {
    return this.links.linkDocument(p, itemId, documentNumber);
  }

  unlinkDocument(p: Principal, itemId: string, documentId: string): Promise<void> {
    return this.links.unlinkDocument(p, itemId, documentId);
  }
}
