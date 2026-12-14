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
      return 'written';
    });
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
