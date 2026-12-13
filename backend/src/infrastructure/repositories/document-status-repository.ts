import type { Db } from '../db/pool.js';
import type { StatusEntry, StatusKind } from '../../domain/document-statuses.js';

/** The status list each document type shows to everyone, as the CFO or GM defined it. */
export class DocumentStatusRepository {
  async forType(db: Db, docTypeId: string): Promise<StatusEntry[]> {
    const r = await db.query(
      'SELECT code, kind, step_no, name_en, name_ar, seq FROM document_type_statuses WHERE doc_type_id = $1 ORDER BY seq',
      [docTypeId],
    );
    return r.rows.map((x) => ({
      code: x.code,
      kind: x.kind as StatusKind,
      stepNo: x.step_no ?? null,
      nameEn: x.name_en ?? null,
      nameAr: x.name_ar ?? null,
      seq: x.seq,
    }));
  }

  /** Every type's list in one query, keyed by document type, for the admin view. */
  async all(db: Db): Promise<Map<string, StatusEntry[]>> {
    const r = await db.query('SELECT doc_type_id, code, kind, step_no, name_en, name_ar, seq FROM document_type_statuses ORDER BY doc_type_id, seq');
    const out = new Map<string, StatusEntry[]>();
    for (const x of r.rows) {
      const list = out.get(x.doc_type_id) ?? [];
      list.push({ code: x.code, kind: x.kind as StatusKind, stepNo: x.step_no ?? null, nameEn: x.name_en ?? null, nameAr: x.name_ar ?? null, seq: x.seq });
      out.set(x.doc_type_id, list);
    }
    return out;
  }

  /** Writes the whole list at once: a type never shows half of one version and half of another. */
  async replace(db: Db, docTypeId: string, entries: readonly StatusEntry[]): Promise<void> {
    await db.query('DELETE FROM document_type_statuses WHERE doc_type_id = $1', [docTypeId]);
    if (entries.length === 0) return;
    await db.query(
      `INSERT INTO document_type_statuses (doc_type_id, code, kind, step_no, name_en, name_ar, seq)
       SELECT $1, s.code, s.kind, s.step_no, s.name_en, s.name_ar, s.seq
       FROM unnest($2::text[], $3::text[], $4::int[], $5::text[], $6::text[], $7::int[])
         AS s(code, kind, step_no, name_en, name_ar, seq)`,
      [
        docTypeId,
        entries.map((e) => e.code),
        entries.map((e) => e.kind),
        entries.map((e) => e.stepNo),
        entries.map((e) => e.nameEn),
        entries.map((e) => e.nameAr),
        entries.map((e) => e.seq),
      ],
    );
  }
}
