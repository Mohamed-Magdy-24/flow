import { can } from '../domain/capabilities.js';
import { conflict, forbiddenBecause, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import { scopeAllowsSite, siteScope, type Principal } from '../domain/authorization.js';
import { ArchiveCore, type LinkedDocument } from './archive-core.js';

/**
 * Links between archive records and live documents, in both directions.
 */
export class ArchiveLinkService extends ArchiveCore {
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
      throw forbiddenBecause('cannot_link_archive', 'Linking archive records is not allowed for your account');
    }
    const doc = await this.pool.query('SELECT id, site_id FROM documents WHERE number = $1', [documentNumber.trim()]);
    const row = doc.rows[0] as { id: string; site_id: string } | undefined;
    const vis = siteScope(p);
    // An unknown number and one the account cannot see look the same.
    if (!row || !scopeAllowsSite(vis,row.site_id)) throw notFound('Document not found');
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
      throw forbiddenBecause('cannot_link_archive', 'Linking archive records is not allowed for your account');
    }
    await withTransaction(this.pool, async (tx) => {
      const del = await tx.query('DELETE FROM archive_item_documents WHERE archive_item_id = $1 AND document_id = $2', [itemId, documentId]);
      if (del.rowCount === 0) throw notFound('Link not found');
      await this.audit.append(tx, { actorId: p.id, entity: 'archive_item', entityId: itemId, action: 'unlink', before: { documentId }, after: null });
    });
  }
}
