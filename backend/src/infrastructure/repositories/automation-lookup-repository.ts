import type { Db } from '../db/pool.js';

/**
 * The installation data automation reads and writes around a run: document types and papers,
 * accounts and roles, and the catalogue codes a definition may name. Kept apart from the run
 * queue so neither side grows into the other.
 */
export class AutomationLookupRepository {
  /** Whether this revision of the paper carries a signature, which freezes what the fields say. */
  async hasSignatureOnRevision(db: Db, documentId: string, revision: number): Promise<boolean> {
    const r = await db.query('SELECT 1 FROM document_signatures WHERE document_id = $1 AND revision = $2 LIMIT 1', [documentId, revision]);
    return (r.rowCount ?? 0) > 0;
  }

  // ---------------------------------------------------------------- the product's own rows

  /** The document type a create_paper action names, with the form schema its values are checked against. */
  async documentTypeByCode(db: Db, code: string): Promise<{ id: string; code: string; workflowId: string; nameEn: string; nameAr: string; formSchema: unknown } | null> {
    const r = await db.query(
      'SELECT id, code, workflow_id, name_en, name_ar, form_schema FROM document_types WHERE code = $1',
      [code],
    );
    const row = r.rows[0];
    if (!row) return null;
    return {
      id: row.id as string,
      code: row.code as string,
      workflowId: row.workflow_id as string,
      nameEn: row.name_en as string,
      nameAr: row.name_ar as string,
      formSchema: row.form_schema,
    };
  }

  /** A person's name for the record, including an account that has since been disabled. */
  async userName(db: Db, id: string): Promise<string | null> {
    const r = await db.query('SELECT full_name FROM users WHERE id = $1', [id]);
    return (r.rows[0]?.full_name as string | undefined) ?? null;
  }

  async documentById(
    db: Db,
    id: string,
    lock = false,
  ): Promise<{
    id: string;
    docTypeId: string;
    workflowId: string;
    number: string | null;
    siteId: string;
    departmentId: string | null;
    creatorId: string;
    status: string;
    currentStep: number | null;
    amount: string | null;
    currency: string | null;
    summary: string;
    payload: {[key: string]: unknown};
    version: number;
    revision: number;
    approvalFields: string[];
  } | null> {
    const r = await db.query(
      `SELECT id, doc_type_id, workflow_id, number, site_id, department_id, creator_id, status, current_step,
              amount, currency, summary, payload, version, revision, approval_fields
         FROM documents WHERE id = $1${lock ? ' FOR UPDATE' : ''}`,
      [id],
    );
    const row = r.rows[0];
    if (!row) return null;
    return {
      id: row.id as string,
      docTypeId: row.doc_type_id as string,
      workflowId: row.workflow_id as string,
      number: (row.number as string | null) ?? null,
      siteId: row.site_id as string,
      departmentId: (row.department_id as string | null) ?? null,
      creatorId: row.creator_id as string,
      status: row.status as string,
      currentStep: (row.current_step as number | null) ?? null,
      amount: (row.amount as string | null) ?? null,
      currency: (row.currency as string | null) ?? null,
      summary: row.summary as string,
      payload: (row.payload as {[key: string]: unknown}) ?? {},
      version: row.version as number,
      revision: row.revision as number,
      approvalFields: row.approval_fields as string[],
    };
  }

  /** The paper a step already raised, found by the unique column that makes it impossible to raise two. */
  async documentOfStep(db: Db, stepId: string): Promise<string | null> {
    const r = await db.query('SELECT id FROM documents WHERE automation_step_id = $1', [stepId]);
    return (r.rows[0]?.id as string | undefined) ?? null;
  }

  /** The first active account holding a role in a factory: what "assign to a role" resolves to. */
  async firstAccountWithRole(db: Db, role: string, siteId: string): Promise<string | null> {
    const r = await db.query(
      `SELECT u.id
         FROM users u
         JOIN user_roles ur ON ur.user_id = u.id
         JOIN roles r ON r.id = ur.role_id
        WHERE r.code = $1 AND u.status = 'active'
          AND EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = $2)
        ORDER BY u.created_at LIMIT 1`,
      [role, siteId],
    );
    return (r.rows[0]?.id as string | undefined) ?? null;
  }

  async accountActive(db: Db, userId: string): Promise<boolean> {
    const r = await db.query(`SELECT 1 FROM users WHERE id = $1 AND status = 'active'`, [userId]);
    return (r.rowCount ?? 0) > 0;
  }

  async grantedTypeCodes(db: Db, userId: string): Promise<string[]> {
    const r = await db.query(
      `SELECT t.code FROM user_type_grants g JOIN document_types t ON t.id = g.doc_type_id WHERE g.user_id = $1`,
      [userId],
    );
    return r.rows.map((x) => x.code as string);
  }

  async documentTypeById(db: Db, id: string): Promise<{ id: string; code: string; formSchema: unknown } | null> {
    const r = await db.query('SELECT id, code, form_schema FROM document_types WHERE id = $1', [id]);
    const row = r.rows[0];
    if (!row) return null;
    return { id: row.id as string, code: row.code as string, formSchema: row.form_schema };
  }

  /** The holder of the paper's open stage, or null when no stage is open. */
  async currentStepHolder(db: Db, documentId: string): Promise<string | null> {
    const r = await db.query(
      `SELECT s.assignee_id
         FROM step_instances s JOIN documents d ON d.id = s.document_id
        WHERE s.document_id = $1 AND s.revision = d.revision AND s.decided_at IS NULL
        ORDER BY s.step_no DESC LIMIT 1`,
      [documentId],
    );
    return (r.rows[0]?.assignee_id as string | undefined) ?? null;
  }

  /** Active accounts holding one role in one factory, for a notify that names a role. */
  async accountsWithRole(db: Db, role: string, siteId: string | null): Promise<string[]> {
    const r = await db.query(
      `SELECT DISTINCT u.id
         FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id
        WHERE r.code = $1 AND u.status = 'active'
          AND ($2::uuid IS NULL OR EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = $2))`,
      [role, siteId],
    );
    return r.rows.map((x) => x.id as string);
  }

  /** Writes a field on a paper, from the engine, bumping the version the rest of the app locks on. */
  async updateDocumentContent(
    db: Db,
    p: { id: string; amount?: string | null; currency?: string | null; summary?: string; payload?: {[key: string]: unknown} },
  ): Promise<void> {
    await db.query(
      `UPDATE documents SET
         amount = CASE WHEN $2 THEN $3 ELSE amount END,
         currency = CASE WHEN $4 THEN $5 ELSE currency END,
         summary = COALESCE($6, summary),
         payload = COALESCE($7::jsonb, payload),
         version = version + 1,
         updated_at = now()
       WHERE id = $1`,
      [p.id, p.amount !== undefined, p.amount ?? null, p.currency !== undefined, p.currency ?? null, p.summary ?? null, p.payload === undefined ? null : JSON.stringify(p.payload)],
    );
  }

  /** The id of a document type by its code, so a capability can be asked about that type and not the company. */
  async typeIdByCode(db: Db, code: string): Promise<string | null> {
    const r = await db.query('SELECT id FROM document_types WHERE code = $1', [code]);
    return (r.rows[0]?.id as string | undefined) ?? null;
  }

  async allTypeCodes(db: Db): Promise<{ code: string; formSchema: unknown }[]> {
    const r = await db.query('SELECT code, form_schema FROM document_types ORDER BY code');
    return r.rows.map((x) => ({ code: x.code as string, formSchema: x.form_schema }));
  }

  async statusCodes(db: Db): Promise<string[]> {
    const r = await db.query('SELECT DISTINCT code FROM document_type_statuses');
    return r.rows.map((x) => x.code as string);
  }

  async roleCodes(db: Db): Promise<string[]> {
    const r = await db.query('SELECT code FROM roles');
    return r.rows.map((x) => x.code as string);
  }

  async accountExists(db: Db, id: string): Promise<boolean> {
    const r = await db.query('SELECT 1 FROM users WHERE id = $1', [id]);
    return (r.rowCount ?? 0) > 0;
  }
}
