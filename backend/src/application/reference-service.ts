import type pg from 'pg';
import { conflict } from '../shared/errors.js';
import type { Db } from '../infrastructure/db/pool.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';

/** One value an external system wrote onto a paper, with where it came from and when. */
export interface ReferenceValue {
  fieldKey: string;
  value: string;
  writtenAt: string;
  connectionId: string | null;
  connectionCode: string | null;
  connectionNameEn: string | null;
  connectionNameAr: string | null;
}

export interface ReferenceWrite {
  documentId: string;
  fieldKey: string;
  value: string;
  integrationId: string | null;
  callId: string | null;
}

/** What a write did: the first value for this field, or the same value arriving again. */
export type ReferenceWriteOutcome = 'written' | 'unchanged';

/**
 * The values an external system writes onto papers. A value lives in its own table, never in the payload
 * an approver decided on, so a code that arrives after the last approval changes nothing anyone saw.
 * One row per paper and field: the same code written twice is written once, and a different code for a
 * field that already has one is refused rather than silently replacing what people have been quoting.
 */
export class ReferenceService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly audit: AuditRepository,
  ) {}

  async list(documentId: string): Promise<ReferenceValue[]> {
    const r = await this.pool.query(
      `SELECT v.field_key, v.value, v.written_at, v.integration_id, i.code, i.name_en, i.name_ar
       FROM document_reference_values v LEFT JOIN integrations i ON i.id = v.integration_id
       WHERE v.document_id = $1 ORDER BY v.field_key`,
      [documentId],
    );
    return r.rows.map((x) => ({
      fieldKey: x.field_key as string,
      value: x.value as string,
      writtenAt: (x.written_at as Date).toISOString(),
      connectionId: (x.integration_id as string | null) ?? null,
      connectionCode: (x.code as string | null) ?? null,
      connectionNameEn: (x.name_en as string | null) ?? null,
      connectionNameAr: (x.name_ar as string | null) ?? null,
    }));
  }

  /** The values of one paper, keyed by field, for the paper's own view. */
  async byField(documentId: string): Promise<Map<string, ReferenceValue>> {
    return new Map((await this.list(documentId)).map((v) => [v.fieldKey, v]));
  }

  /**
   * Writes a value onto a paper. The row, the timeline entry and the audit entry commit together, so a
   * code is never visible on a paper without the record of who put it there.
   */
  async write(input: ReferenceWrite): Promise<ReferenceWriteOutcome> {
    const value = input.value.trim();
    if (value.length === 0) throw conflict('The system answered with an empty code');
    return withTransaction(this.pool, async (tx) => {
      const inserted = await tx.query(
        `INSERT INTO document_reference_values (document_id, field_key, value, integration_id, call_id)
         VALUES ($1, $2, $3, $4, $5) ON CONFLICT (document_id, field_key) DO NOTHING RETURNING value`,
        [input.documentId, input.fieldKey, value, input.integrationId, input.callId],
      );
      if (inserted.rowCount === 0) {
        const existing = await tx.query('SELECT value FROM document_reference_values WHERE document_id = $1 AND field_key = $2', [
          input.documentId,
          input.fieldKey,
        ]);
        const current = existing.rows[0]?.value as string | undefined;
        if (current === value) return 'unchanged';
        throw conflict(`This paper already carries ${current} for that field, and a code that has been issued is not overwritten`, {
          field: input.fieldKey,
        });
      }
      await this.record(tx, input, value);
      await this.propagate(tx, input, value);
      return 'written';
    });
  }

  /**
   * The code belongs to the work, not to one sheet of it. A dependent paper raised from this one —
   * spawned by a stage or invoked as a subflow — carries the same Navision serial when its type
   * declares the same reference field, so the accountant never re-enters or re-issues it and the
   * child can send it back to Navision as its own. Navision stays the only source: the value is
   * copied from the parent's system-written row, never typed by a person, and a child already
   * carrying a different code stops the write instead of being silently renumbered.
   */
  private async propagate(tx: Db, input: ReferenceWrite, value: string): Promise<void> {
    const children = await tx.query<{ id: string }>(
      `WITH RECURSIVE tree(id, depth) AS (
         SELECT child_document_id, 1 FROM document_links WHERE parent_document_id = $1
         UNION ALL
         SELECT l.child_document_id, t.depth + 1 FROM document_links l JOIN tree t ON l.parent_document_id = t.id
          WHERE t.depth < 10
       )
       SELECT DISTINCT t.id FROM tree t
       JOIN documents d ON d.id = t.id
       JOIN document_types ty ON ty.id = d.doc_type_id
       WHERE EXISTS (
         SELECT 1 FROM jsonb_array_elements(COALESCE(ty.form_schema->'fields', '[]'::jsonb)) f
          WHERE f->>'key' = $2 AND f->>'reference' = 'true'
       )`,
      [input.documentId, input.fieldKey],
    );
    for (const child of children.rows) {
      const inserted = await tx.query(
        `INSERT INTO document_reference_values (document_id, field_key, value, integration_id, call_id)
         VALUES ($1, $2, $3, $4, $5) ON CONFLICT (document_id, field_key) DO NOTHING RETURNING value`,
        [child.id, input.fieldKey, value, input.integrationId, input.callId],
      );
      if (inserted.rowCount === 0) {
        const existing = await tx.query('SELECT value FROM document_reference_values WHERE document_id = $1 AND field_key = $2', [
          child.id,
          input.fieldKey,
        ]);
        const current = existing.rows[0]?.value as string | undefined;
        if (current !== value) {
          throw conflict(
            `A dependent paper already carries ${current} for that field, and a code Navision issued is not overwritten`,
            { field: input.fieldKey },
          );
        }
        continue;
      }
      await this.record(tx, { ...input, documentId: child.id }, value);
    }
  }

  /**
   * A dependent paper born after Navision already numbered its parent starts with that serial,
   * for every reference field its own type declares. Runs inside the spawn/subflow transaction,
   * so the child is never visible without the code its parent already carries.
   */
  async inheritFromParent(
    tx: Db,
    parentId: string,
    childId: string,
    childReferenceKeys: readonly string[],
  ): Promise<number> {
    if (childReferenceKeys.length === 0) return 0;
    const inherited = await tx.query<{ field_key: string; value: string; integration_id: string | null; call_id: string | null }>(
      `INSERT INTO document_reference_values (document_id, field_key, value, integration_id, call_id)
       SELECT $2, field_key, value, integration_id, call_id FROM document_reference_values
        WHERE document_id = $1 AND field_key = ANY($3::text[])
       ON CONFLICT (document_id, field_key) DO NOTHING
       RETURNING field_key, value, integration_id, call_id`,
      [parentId, childId, [...childReferenceKeys]],
    );
    for (const row of inherited.rows) {
      await this.record(
        tx,
        { documentId: childId, fieldKey: row.field_key, value: row.value, integrationId: row.integration_id, callId: row.call_id },
        row.value,
      );
    }
    return inherited.rowCount ?? 0;
  }

  private async record(tx: Db, input: ReferenceWrite, value: string): Promise<void> {
    await tx.query(
      `INSERT INTO document_system_events (document_id, kind, field_key, value, integration_id, call_id)
       VALUES ($1, 'reference_written', $2, $3, $4, $5)`,
      [input.documentId, input.fieldKey, value, input.integrationId, input.callId],
    );
    await this.audit.append(tx, {
      actorId: null,
      entity: 'document',
      entityId: input.documentId,
      action: 'reference_updated',
      before: null,
      after: { field: input.fieldKey, value, integrationId: input.integrationId, callId: input.callId },
    });
  }

  /** The paper's timeline entries a system wrote, oldest first. Never a decision: a separate list. */
  async events(documentId: string): Promise<{ kind: string; fieldKey: string | null; value: string | null; connectionCode: string | null; connectionNameEn: string | null; connectionNameAr: string | null; at: string }[]> {
    const r = await this.pool.query(
      `SELECT e.kind, e.field_key, e.value, e.at, i.code, i.name_en, i.name_ar
       FROM document_system_events e LEFT JOIN integrations i ON i.id = e.integration_id
       WHERE e.document_id = $1 ORDER BY e.at, e.id`,
      [documentId],
    );
    return r.rows.map((x) => ({
      kind: x.kind as string,
      fieldKey: (x.field_key as string | null) ?? null,
      value: (x.value as string | null) ?? null,
      connectionCode: (x.code as string | null) ?? null,
      connectionNameEn: (x.name_en as string | null) ?? null,
      connectionNameAr: (x.name_ar as string | null) ?? null,
      at: (x.at as Date).toISOString(),
    }));
  }
}
