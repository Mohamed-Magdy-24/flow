import type pg from 'pg';

type Db = pg.Pool | pg.PoolClient;

export interface DelegationRow {
  id: string;
  delegatorId: string;
  delegatorName: string;
  delegateId: string;
  delegateName: string;
  startsAt: Date;
  endsAt: Date;
  docTypeIds: string[] | null;
  createdBy: string;
  /** Set only for an escalation transfer (#13): the one paper this deputy may act on. */
  documentId: string | null;
  /** 'manual' deputy (#14) or automatic 'escalation' transfer (#13). */
  origin: string;
}

const SELECT = `SELECT d.id, d.delegator_id, a.full_name AS delegator_name, d.delegate_id, b.full_name AS delegate_name,
    d.starts_at, d.ends_at, d.doc_type_ids, d.created_by, d.document_id, d.origin
  FROM delegations d JOIN users a ON a.id = d.delegator_id JOIN users b ON b.id = d.delegate_id`;

const map = (r: pg.QueryResultRow): DelegationRow => ({
  id: r.id,
  delegatorId: r.delegator_id,
  delegatorName: r.delegator_name,
  delegateId: r.delegate_id,
  delegateName: r.delegate_name,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
  docTypeIds: r.doc_type_ids,
  createdBy: r.created_by,
  documentId: r.document_id ?? null,
  origin: r.origin ?? 'manual',
});

export class DelegationRepository {
  async create(db: Db, row: { delegatorId: string; delegateId: string; startsAt: Date; endsAt: Date; docTypeIds: string[] | null; createdBy: string; documentId?: string | null; origin?: string }): Promise<DelegationRow> {
    const ins = await db.query(
      `INSERT INTO delegations (delegator_id, delegate_id, starts_at, ends_at, doc_type_ids, created_by, document_id, origin)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [row.delegatorId, row.delegateId, row.startsAt, row.endsAt, row.docTypeIds, row.createdBy, row.documentId ?? null, row.origin ?? 'manual'],
    );
    return (await this.findById(db, ins.rows[0].id))!;
  }

  async findById(db: Db, id: string): Promise<DelegationRow | null> {
    const r = await db.query(`${SELECT} WHERE d.id = $1`, [id]);
    return r.rows[0] ? map(r.rows[0]) : null;
  }

  async listFor(db: Db, userId: string, all: boolean): Promise<DelegationRow[]> {
    const r = all
      ? await db.query(`${SELECT} ORDER BY d.ends_at DESC`)
      : await db.query(`${SELECT} WHERE d.delegator_id = $1 OR d.delegate_id = $1 ORDER BY d.ends_at DESC`, [userId]);
    return r.rows.map(map);
  }

  async remove(db: Db, id: string): Promise<void> {
    await db.query(`DELETE FROM delegations WHERE id = $1`, [id]);
  }

  /**
   * Ids of delegators whose active delegation covers this delegate, document
   * type and paper. A delegation scoped to one paper (escalation transfer)
   * covers that paper only; an unscoped deputy covers every paper of the type.
   */
  async activeDelegatorIds(db: Db, delegateId: string, docTypeId: string, documentId?: string): Promise<string[]> {
    const r = await db.query(
      `SELECT delegator_id FROM delegations
       WHERE delegate_id = $1 AND starts_at <= now() AND ends_at > now()
         AND (doc_type_ids IS NULL OR $2 = ANY(doc_type_ids))
         AND (document_id IS NULL OR document_id = $3)`,
      [delegateId, docTypeId, documentId ?? null],
    );
    return r.rows.map((x) => x.delegator_id as string);
  }

  /** Active delegates covering the given delegators for a document type and paper. */
  async activeDelegatesOf(db: Db, delegatorIds: string[], docTypeId: string, documentId?: string): Promise<{ delegatorId: string; delegateId: string }[]> {
    if (delegatorIds.length === 0) return [];
    const r = await db.query(
      `SELECT delegator_id, delegate_id FROM delegations
       WHERE delegator_id = ANY($1::uuid[]) AND starts_at <= now() AND ends_at > now()
         AND (doc_type_ids IS NULL OR $2 = ANY(doc_type_ids))
         AND (document_id IS NULL OR document_id = $3)`,
      [delegatorIds, docTypeId, documentId ?? null],
    );
    return r.rows.map((x) => ({ delegatorId: x.delegator_id as string, delegateId: x.delegate_id as string }));
  }
}
