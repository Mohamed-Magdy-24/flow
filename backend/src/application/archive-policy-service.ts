import { can } from '../domain/capabilities.js';
import { conflict, forbidden, notFound } from '../shared/errors.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { Principal } from '../domain/authorization.js';
import { ArchiveCore, ARCHIVE_FILE_NAME_MAX, ARCHIVE_TITLE_MAX, ISO_DATE_LENGTH, type ClosedDocRow } from './archive-core.js';

/**
 * The auto-archive rule: how many days after a document closes it is filed into
 * the archive automatically, plus the manual and scheduled filing paths.
 */
export class ArchivePolicyService extends ArchiveCore {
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
}
