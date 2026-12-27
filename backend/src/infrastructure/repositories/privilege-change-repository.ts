import type { Db } from '../db/pool.js';
import type {
  Classification, PrivilegeChangeKind, PrivilegeChangeStatus, SettledPrivilegeChangeStatus,
} from '../../domain/privilege-change/classify.js';

/** One maker-checker proposal (migration 115), as stored. */
export interface PrivilegeChangeRow {
  readonly id: string;
  readonly kind: PrivilegeChangeKind;
  readonly operation: string;
  readonly status: PrivilegeChangeStatus;
  readonly makerId: string;
  readonly checkerId: string | null;
  readonly beneficiaryUserId: string | null;
  readonly subject: {[key: string]: unknown};
  readonly targetId: string | null;
  readonly classification: Classification['classification'];
  readonly selfBenefit: boolean;
  readonly lockoutRisk: boolean;
  readonly reasons: string[];
  readonly diff: unknown[];
  readonly payload: {[key: string]: unknown};
  readonly baseSnapshot: unknown;
  readonly baseHash: string;
  readonly result: unknown;
  readonly decisionNote: string | null;
  readonly createdAt: Date;
  readonly decidedAt: Date | null;
  readonly appliedAt: Date | null;
  readonly makerName?: string | null;
  readonly checkerName?: string | null;
}

export interface PrivilegeChangeInsert {
  readonly kind: PrivilegeChangeKind;
  readonly operation: string;
  readonly makerId: string;
  readonly beneficiaryUserId: string | null;
  readonly subject: {[key: string]: unknown};
  readonly targetId: string | null;
  readonly classification: Classification;
  readonly payload: {[key: string]: unknown};
  readonly baseSnapshot: unknown;
  readonly baseHash: string;
}

const COLUMNS = `p.id, p.kind, p.operation, p.status, p.maker_id, p.checker_id, p.beneficiary_user_id,
  p.subject, p.target_id, p.classification, p.self_benefit, p.lockout_risk, p.reasons, p.diff,
  p.payload, p.base_snapshot, p.base_hash, p.result, p.decision_note, p.created_at, p.decided_at, p.applied_at`;

const toRow = (x: {[key: string]: unknown}): PrivilegeChangeRow => ({
  id: x.id as string,
  kind: x.kind as PrivilegeChangeKind,
  operation: x.operation as string,
  status: x.status as PrivilegeChangeRow['status'],
  makerId: x.maker_id as string,
  checkerId: (x.checker_id as string | null) ?? null,
  beneficiaryUserId: (x.beneficiary_user_id as string | null) ?? null,
  subject: (x.subject as {[key: string]: unknown}) ?? {},
  targetId: (x.target_id as string | null) ?? null,
  classification: x.classification as PrivilegeChangeRow['classification'],
  selfBenefit: x.self_benefit === true,
  lockoutRisk: x.lockout_risk === true,
  reasons: (x.reasons as string[]) ?? [],
  diff: (x.diff as unknown[]) ?? [],
  payload: (x.payload as {[key: string]: unknown}) ?? {},
  baseSnapshot: x.base_snapshot ?? null,
  baseHash: x.base_hash as string,
  result: x.result ?? null,
  decisionNote: (x.decision_note as string | null) ?? null,
  createdAt: x.created_at as Date,
  decidedAt: (x.decided_at as Date | null) ?? null,
  appliedAt: (x.applied_at as Date | null) ?? null,
  makerName: (x.maker_name as string | null) ?? null,
  checkerName: (x.checker_name as string | null) ?? null,
});

export class PrivilegeChangeRepository {
  async insert(db: Db, input: PrivilegeChangeInsert): Promise<string> {
    const c = input.classification;
    const r = await db.query<{ id: string }>(
      `INSERT INTO privilege_change_requests
         (kind, operation, maker_id, beneficiary_user_id, subject, target_id, classification,
          self_benefit, lockout_risk, reasons, diff, payload, base_snapshot, base_hash)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
      [
        input.kind, input.operation, input.makerId, input.beneficiaryUserId,
        JSON.stringify(input.subject), input.targetId, c.classification, c.selfBenefit,
        c.lockoutRisk, JSON.stringify(c.reasons), JSON.stringify(c.diff),
        JSON.stringify(input.payload), JSON.stringify(input.baseSnapshot ?? null), input.baseHash,
      ],
    );
    return r.rows[0]!.id;
  }

  async byId(db: Db, id: string, forUpdate = false): Promise<PrivilegeChangeRow | null> {
    const r = await db.query(
      `SELECT ${COLUMNS}, mu.full_name AS maker_name, cu.full_name AS checker_name
         FROM privilege_change_requests p
         LEFT JOIN users mu ON mu.id = p.maker_id
         LEFT JOIN users cu ON cu.id = p.checker_id
        WHERE p.id = $1 ${forUpdate ? 'FOR UPDATE OF p' : ''}`,
      [id],
    );
    return r.rows[0] ? toRow(r.rows[0]) : null;
  }

  async list(
    db: Db,
    filter: { status?: string; kind?: string; makerId?: string },
    limit: number,
  ): Promise<PrivilegeChangeRow[]> {
    const r = await db.query(
      `SELECT ${COLUMNS}, mu.full_name AS maker_name, cu.full_name AS checker_name
         FROM privilege_change_requests p
         LEFT JOIN users mu ON mu.id = p.maker_id
         LEFT JOIN users cu ON cu.id = p.checker_id
        WHERE ($1::text IS NULL OR p.status = $1)
          AND ($2::text IS NULL OR p.kind = $2)
          AND ($3::uuid IS NULL OR p.maker_id = $3)
        ORDER BY CASE WHEN p.status = 'pending' THEN 0 ELSE 1 END, p.created_at DESC
        LIMIT $4`,
      [filter.status ?? null, filter.kind ?? null, filter.makerId ?? null, limit],
    );
    return r.rows.map(toRow);
  }

  async decide(
    db: Db,
    id: string,
    decision: {
      status: SettledPrivilegeChangeStatus;
      checkerId: string | null;
      note: string | null;
      result?: unknown;
    },
  ): Promise<void> {
    await db.query(
      `UPDATE privilege_change_requests
          SET status = $2, checker_id = $3, decision_note = $4, result = $5,
              decided_at = now(), applied_at = CASE WHEN $2 = 'approved' THEN now() ELSE applied_at END
        WHERE id = $1 AND status = 'pending'`,
      [id, decision.status, decision.checkerId, decision.note, JSON.stringify(decision.result ?? null)],
    );
  }

  /**
   * Accounts that may check a capability: an allow rule about them (person, role,
   * department, factory or everyone) and no hard deny about them. This only picks
   * who is notified; approval itself re-checks the capability on a fresh principal.
   */
  async checkerIds(db: Db, capabilities: readonly string[]): Promise<string[]> {
    const r = await db.query<{ id: string }>(
      `SELECT DISTINCT u.id FROM users u
        WHERE u.status = 'active'
          AND EXISTS (SELECT 1 FROM access_rules ar
                       WHERE ar.action = ANY($1::text[]) AND ar.effect = 'allow'
                         AND (ar.expires_at IS NULL OR ar.expires_at > now())
                         AND (ar.subject_kind = 'everyone'
                              OR (ar.subject_kind = 'person' AND ar.subject_user_id = u.id)
                              OR (ar.subject_kind = 'role' AND EXISTS (
                                    SELECT 1 FROM user_roles ur JOIN roles ro ON ro.id = ur.role_id
                                     WHERE ur.user_id = u.id AND ro.code = ar.subject_role_code AND ro.active))
                              OR (ar.subject_kind = 'department' AND ar.subject_department_id = u.department_id)
                              OR (ar.subject_kind = 'factory' AND EXISTS (
                                    SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = ar.subject_site_id))))
          AND NOT EXISTS (SELECT 1 FROM access_rules ar
                           WHERE ar.action = ANY($1::text[]) AND ar.effect = 'deny' AND ar.hard_deny
                             AND ar.resource_kind = 'global'
                             AND (ar.expires_at IS NULL OR ar.expires_at > now())
                             AND (ar.subject_kind = 'everyone'
                                  OR (ar.subject_kind = 'person' AND ar.subject_user_id = u.id)
                                  OR (ar.subject_kind = 'role' AND EXISTS (
                                        SELECT 1 FROM user_roles ur JOIN roles ro ON ro.id = ur.role_id
                                         WHERE ur.user_id = u.id AND ro.code = ar.subject_role_code))))`,
      [[...capabilities]],
    );
    return r.rows.map((x) => x.id);
  }
}
