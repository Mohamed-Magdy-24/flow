import { __PaperPushService_dispatchDue as __delegate_PaperPushService_dispatchDue, __PaperPushService_queueDue as __delegate_PaperPushService_queueDue } from './dispatch-and-queue.js';
import type pg from 'pg';
import { valueAt } from '../../domain/odata-records.js';
import { findReferenceField } from '../../domain/reference-fields.js';
import { formSchemaDef } from '../../domain/form-schema.js';
import type { ODataSourceService } from '../odata-source-service.js';
import type { ReferenceService } from '../reference-service.js';
import type { RuleRow, PaperContext, PushPass } from './dispatch-and-queue.js';

export class PaperPushService {
constructor(
     readonly pool: pg.Pool,
     readonly sources: ODataSourceService,
     readonly references: ReferenceService,
  ) {}
 async attempt(
    row: RuleRow & { document_id: string; request: {[key: string]: unknown} },
    callId: string,
  ): Promise<{ status: number; body: string; codeWritten: boolean; note: string | null }> {
    if (!row.source_id) throw new Error('The rule has no external source to write to');
    if (!row.target_entity_set) throw new Error('The rule has no record set to write to');
    const document = await this.loadPaper(row.document_id);
    if (!document) throw new Error('The paper this push belongs to no longer exists');
    const schema = formSchemaDef.parse(document.formSchema);
    const fieldKey = row.reference_field ?? '';
    const referenceField = fieldKey ? findReferenceField(schema, fieldKey) : null;
    if (fieldKey && !referenceField) throw new Error(`The document type no longer declares ${fieldKey} as a reference field`);

    const values = this.valuesFor(row.field_map, document.context);
    const existing = await this.references.byField(row.document_id);
    const carried = fieldKey ? existing.get(fieldKey)?.value : undefined;
    const answer = carried
      ? await this.sources.updateRecord(row.integration_id, row.source_id, row.target_entity_set, carried, row.update_method, values)
      : await this.sources.createRecord(row.integration_id, row.source_id, row.target_entity_set, values);
    if (!answer.ok) throw new Error(answer.failure ?? `The system of record answered ${answer.status}`);

    const code = row.code_response_field ? this.codeFrom(answer.body, row.code_response_field) : null;
    if (!code) return { status: answer.status, body: answer.body, codeWritten: false, note: null };
    if (!fieldKey) {
      return { status: answer.status, body: answer.body, codeWritten: false, note: 'The answer carried a code but the rule names no reference field to keep it in' };
    }
    const outcome = await this.references.write({
      documentId: row.document_id,
      fieldKey,
      value: code,
      integrationId: row.integration_id,
      callId,
    });
    return { status: answer.status, body: answer.body, codeWritten: outcome === 'written', note: outcome === 'unchanged' ? 'The paper already carried this code' : null };
  }
 valuesFor(fieldMap: {[key: string]: string}, context: PaperContext): {[key: string]: unknown} {
    const values: {[key: string]: unknown} = {};
    for (const [from, to] of Object.entries(fieldMap)) {
      const value = valueAt(context, from);
      if (value !== undefined && value !== null) values[to] = value;
    }
    if (Object.keys(values).length === 0) throw new Error('The field map sends nothing: no value it names is on this paper');
    return values;
  }
 codeFrom(body: string, path: string): string | null {
    if (body.trim().length === 0) return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(body);
    } catch {
      return null;
    }
    const value = valueAt(parsed, path);
    if (value === null || value === undefined) return null;
    const text = typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '';
    return text.length > 0 && text.length <= 200 ? text : null;
  }
 async loadPaper(documentId: string): Promise<{ formSchema: unknown; context: PaperContext } | null> {
    const r = await this.pool.query(
      `SELECT d.id, d.number, d.summary, d.amount, d.currency, d.status, d.current_step, d.revision, d.payload, d.created_at,
              d.submitted_at, t.code AS type_code, t.form_schema, s.code AS site_code
       FROM documents d JOIN document_types t ON t.id = d.doc_type_id JOIN sites s ON s.id = d.site_id
       WHERE d.id = $1`,
      [documentId],
    );
    const row = r.rows[0];
    if (!row) return null;
    const reference: {[key: string]: string} = {};
    for (const [key, value] of await this.references.byField(documentId)) reference[key] = value.value;
    return {
      formSchema: row.form_schema,
      context: {
        document: {
          id: row.id,
          number: row.number,
          typeCode: row.type_code,
          siteCode: row.site_code,
          summary: row.summary,
          amount: row.amount === null ? null : String(row.amount),
          currency: row.currency,
          status: row.status,
          createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
          submittedAt: row.submitted_at instanceof Date ? row.submitted_at.toISOString() : row.submitted_at,
        },
        payload: (row.payload as {[key: string]: unknown}) ?? {},
        reference,
      },
    };
  }
async rules(integrationId: string): Promise<RuleRow[]> {
    const r = await this.pool.query(
      `SELECT m.id, m.integration_id, m.source_id, m.type_code, m.trigger_status_code, m.reference_field,
              m.target_entity_set, m.code_response_field, m.update_method, m.field_map,
              i.code, i.name_en, i.name_ar
       FROM integration_mappings m JOIN integrations i ON i.id = m.integration_id
       WHERE m.integration_id = $1 AND m.target_kind = 'push_document' ORDER BY m.created_at`,
      [integrationId],
    );
    return r.rows as unknown as RuleRow[];
  }
async history(documentId: string): Promise<{ id: string; state: string; attempt: number; status: number | null; error: string | null; createdAt: string }[]> {
    const r = await this.pool.query(
      `SELECT id, state, attempt, response_status, error, created_at FROM integration_calls
       WHERE document_id = $1 AND event = 'paper.push' ORDER BY created_at DESC LIMIT 20`,
      [documentId],
    );
    return r.rows.map((x) => ({
      id: x.id as string,
      state: x.state as string,
      attempt: x.attempt as number,
      status: (x.response_status as number | null) ?? null,
      error: (x.error as string | null) ?? null,
      createdAt: (x.created_at as Date).toISOString(),
    }));
  }

  dispatchDue(limit?: number): Promise<PushPass> { return __delegate_PaperPushService_dispatchDue.call(this, limit); }
  queueDue(limit?: number): Promise<number> { return __delegate_PaperPushService_queueDue.call(this, limit); }
}

