import type pg from 'pg';
import { containsPattern } from '../db/like.js';

export interface ArchiveItemRow {
  id: string;
  siteId: string;
  siteCode: string;
  typeCode: string;
  title: string;
  referenceNo: string | null;
  docDate: string;
  notes: string | null;
  fileCount: number;
  createdBy: string;
  createdByName: string;
  createdAt: string;
}

export interface ArchiveFileRow {
  id: string;
  itemId: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  storageKey: string;
  sha256: string;
  uploadedBy: string;
  uploadedByName: string;
  createdAt: string;
}

const ITEM_SELECT = `
  SELECT i.id, i.site_id AS "siteId", s.code AS "siteCode", i.type_code AS "typeCode", i.title,
         i.reference_no AS "referenceNo", i.doc_date::text AS "docDate", i.notes,
         (SELECT count(*) FROM archive_files f WHERE f.item_id = i.id)::int AS "fileCount",
         i.created_by AS "createdBy", u.full_name AS "createdByName", i.created_at AS "createdAt"
  FROM archive_items i
  JOIN sites s ON s.id = i.site_id
  JOIN users u ON u.id = i.created_by`;

const FILE_SELECT = `
  SELECT f.id, f.item_id AS "itemId", f.file_name AS "fileName", f.mime_type AS "mimeType",
         f.byte_size AS "byteSize", f.storage_key AS "storageKey", f.sha256,
         f.uploaded_by AS "uploadedBy", u.full_name AS "uploadedByName", f.created_at AS "createdAt"
  FROM archive_files f JOIN users u ON u.id = f.uploaded_by`;

export interface ArchiveSearch {
  siteIds: readonly string[];
  /** When set, q also matches live documents linked to the record, limited to these factories. */
  linkedSiteIds?: readonly string[];
  q?: string;
  typeCode?: string;
  siteId?: string;
  year?: number;
  month?: number;
  day?: number;
  /** Inclusive document-date range (YYYY-MM-DD). */
  dateFrom?: string;
  dateTo?: string;
  /** Inclusive filed-on range, as whole UTC days. */
  createdFrom?: string;
  createdTo?: string;
  creatorId?: string;
  /** Every record filed by a person of this department, whoever he is. */
  creatorDepartmentId?: string;
  hasFiles?: boolean;
  sort?: 'docDate' | 'created' | 'title';
  limit: number;
  offset: number;
  /** Matches are counted only up to this many rows, so one search stays fast however large the archive grows. */
  totalCap: number;
}

export class ArchiveRepository {
  async insertItem(
    db: pg.Pool | pg.PoolClient,
    row: { siteId: string; typeCode: string; title: string; referenceNo: string | null; docDate: string; notes: string | null; createdBy: string },
  ): Promise<string> {
    const r = await db.query(
      `INSERT INTO archive_items (site_id, type_code, title, reference_no, doc_date, notes, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [row.siteId, row.typeCode, row.title, row.referenceNo, row.docDate, row.notes, row.createdBy],
    );
    return r.rows[0].id as string;
  }

  async insertFile(
    db: pg.Pool | pg.PoolClient,
    row: { itemId: string; fileName: string; mimeType: string; byteSize: number; storageKey: string; sha256: string; uploadedBy: string },
  ): Promise<string> {
    const r = await db.query(
      `INSERT INTO archive_files (item_id, file_name, mime_type, byte_size, storage_key, sha256, uploaded_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [row.itemId, row.fileName, row.mimeType, row.byteSize, row.storageKey, row.sha256, row.uploadedBy],
    );
    return r.rows[0].id as string;
  }

  async setFileText(db: pg.Pool | pg.PoolClient, fileId: string, text: string, source: string): Promise<void> {
    await db.query('UPDATE archive_files SET content_text = $2, text_source = $3 WHERE id = $1', [fileId, text, source]);
  }

  async findItem(db: pg.Pool | pg.PoolClient, id: string): Promise<ArchiveItemRow | null> {
    const r = await db.query(`${ITEM_SELECT} WHERE i.id = $1 AND i.deleted_at IS NULL`, [id]);
    return r.rows[0] ?? null;
  }

  async findFile(db: pg.Pool | pg.PoolClient, id: string): Promise<(ArchiveFileRow & { itemSiteId: string }) | null> {
    const r = await db.query(
      `SELECT f.id, f.item_id AS "itemId", f.file_name AS "fileName", f.mime_type AS "mimeType",
              f.byte_size AS "byteSize", f.storage_key AS "storageKey", f.sha256,
              f.uploaded_by AS "uploadedBy", u.full_name AS "uploadedByName", f.created_at AS "createdAt",
              i.site_id AS "itemSiteId"
       FROM archive_files f JOIN users u ON u.id = f.uploaded_by
       JOIN archive_items i ON i.id = f.item_id WHERE f.id = $1 AND i.deleted_at IS NULL`,
      [id],
    );
    return r.rows[0] ?? null;
  }

  async filesOfItem(db: pg.Pool | pg.PoolClient, itemId: string): Promise<ArchiveFileRow[]> {
    const r = await db.query(`${FILE_SELECT} WHERE f.item_id = $1 ORDER BY f.created_at`, [itemId]);
    return r.rows;
  }

  /** The live item that already holds this exact file content, for duplicate refusal. */
  async findBySha(db: pg.Pool | pg.PoolClient, sha256: string): Promise<{ fileId: string; itemId: string } | null> {
    const r = await db.query(
      `SELECT f.id AS "fileId", f.item_id AS "itemId" FROM archive_files f
       JOIN archive_items i ON i.id = f.item_id WHERE f.sha256 = $1 AND i.deleted_at IS NULL LIMIT 1`,
      [sha256],
    );
    return r.rows[0] ?? null;
  }

  async search(db: pg.Pool | pg.PoolClient, s: ArchiveSearch): Promise<{ items: ArchiveItemRow[]; total: number; totalCapped: boolean }> {
    const where: string[] = ['i.deleted_at IS NULL', 'i.site_id = ANY($1)'];
    const params: unknown[] = [[...s.siteIds]];
    if (s.q) {
      params.push(containsPattern(s.q));
      where.push(`(i.title ILIKE $${params.length} OR i.reference_no ILIKE $${params.length} OR i.notes ILIKE $${params.length}
        OR i.type_code ILIKE $${params.length} OR i.doc_date::text ILIKE $${params.length}
        OR EXISTS (SELECT 1 FROM sites qs WHERE qs.id = i.site_id AND qs.code ILIKE $${params.length})
        OR EXISTS (SELECT 1 FROM users qu WHERE qu.id = i.created_by AND qu.full_name ILIKE $${params.length})
        OR EXISTS (SELECT 1 FROM archive_files af WHERE af.item_id = i.id AND (af.file_name ILIKE $${params.length} OR af.content_text ILIKE $${params.length}))`
        + (s.linkedSiteIds
          ? ` OR EXISTS (SELECT 1 FROM archive_item_documents l JOIN documents ld ON ld.id = l.document_id
               WHERE l.archive_item_id = i.id AND ld.site_id = ANY($${params.push([...s.linkedSiteIds])})
                 AND (ld.number ILIKE $${params.length - 1} OR ld.summary ILIKE $${params.length - 1} OR ld.payload->>'payee' ILIKE $${params.length - 1}))`
          : '')
        + ')');
    }
    if (s.siteId) { params.push(s.siteId); where.push(`i.site_id = $${params.length}`); }
    // Exact type, case aside: a type code is a code, and '_' in it is not a wildcard.
    if (s.typeCode) { params.push(s.typeCode); where.push(`lower(i.type_code) = lower($${params.length})`); }
    if (s.dateFrom) { params.push(s.dateFrom); where.push(`i.doc_date >= $${params.length}::date`); }
    if (s.dateTo) { params.push(s.dateTo); where.push(`i.doc_date <= $${params.length}::date`); }
    if (s.createdFrom) { params.push(s.createdFrom); where.push(`i.created_at >= $${params.length}::date`); }
    if (s.createdTo) { params.push(s.createdTo); where.push(`i.created_at < ($${params.length}::date + interval '1 day')`); }
    if (s.creatorId) { params.push(s.creatorId); where.push(`i.created_by = $${params.length}`); }
    if (s.creatorDepartmentId) {
      params.push(s.creatorDepartmentId);
      where.push(`i.created_by IN (SELECT du.id FROM users du WHERE du.department_id = $${params.length})`);
    }
    if (s.hasFiles !== undefined) {
      where.push(`${s.hasFiles ? 'EXISTS' : 'NOT EXISTS'} (SELECT 1 FROM archive_files hf WHERE hf.item_id = i.id)`);
    }
    if (s.year) { params.push(s.year); where.push(`EXTRACT(YEAR FROM i.doc_date) = $${params.length}`); }
    if (s.month) { params.push(s.month); where.push(`EXTRACT(MONTH FROM i.doc_date) = $${params.length}`); }
    if (s.day) { params.push(s.day); where.push(`EXTRACT(DAY FROM i.doc_date) = $${params.length}`); }
    const cond = where.join(' AND ');
    const total = (await db.query(`SELECT count(*)::int AS c FROM (SELECT 1 FROM archive_items i WHERE ${cond} LIMIT $${params.length + 1}) capped`, [...params, s.totalCap])).rows[0].c as number;
    params.push(s.limit, s.offset);
    const order =
      s.sort === 'created'
        ? 'i.created_at DESC'
        : s.sort === 'title'
          ? 'lower(i.title) ASC, i.doc_date DESC'
          : 'i.doc_date DESC, i.created_at DESC';
    const r = await db.query(`${ITEM_SELECT} WHERE ${cond} ORDER BY ${order} LIMIT $${params.length - 1} OFFSET $${params.length}`, params);
    return { items: r.rows, total, totalCapped: total >= s.totalCap };
  }

  async softDelete(db: pg.Pool | pg.PoolClient, id: string, by: string): Promise<void> {
    await db.query('UPDATE archive_items SET deleted_at = now(), deleted_by = $2 WHERE id = $1', [id, by]);
  }
}
