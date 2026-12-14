import type pg from 'pg';
import type { Condition } from '../../domain/rules/condition.js';
import type { ResourceKind, Rule, RuleEffect, RulePrincipal, SubjectKind } from '../../domain/rules/rule.js';

type Db = pg.Pool | pg.PoolClient;

interface RuleRow {
  id: string;
  code: string;
  subject_kind: SubjectKind;
  subject_user_id: string | null;
  subject_role_code: string | null;
  subject_site_id: string | null;
  subject_department_id: string | null;
  action: string;
  resource_kind: ResourceKind;
  resource_site_id: string | null;
  resource_department_id: string | null;
  resource_document_type_id: string | null;
  resource_step_id: string | null;
  resource_paper_id: string | null;
  resource_name: string | null;
  resource_counterpart_site_id: string | null;
  condition: Condition | null;
  effect: RuleEffect;
  hard_deny: boolean;
  priority: number;
  expires_at: Date | null;
  origin: 'generated' | 'manual';
  note: string | null;
}

const COLUMNS = `id, code, subject_kind, subject_user_id, subject_role_code, subject_site_id, subject_department_id,
  action, resource_kind, resource_site_id, resource_department_id, resource_document_type_id, resource_step_id,
  resource_paper_id, resource_name, resource_counterpart_site_id, condition, effect, hard_deny, priority, expires_at,
  origin, note`;

function toRule(row: RuleRow): Rule {
  return {
    id: row.id,
    code: row.code,
    subject: {
      kind: row.subject_kind,
      userId: row.subject_user_id,
      roleCode: row.subject_role_code,
      siteId: row.subject_site_id,
      departmentId: row.subject_department_id,
    },
    action: row.action,
    resource: {
      kind: row.resource_kind,
      siteId: row.resource_site_id,
      departmentId: row.resource_department_id,
      documentTypeId: row.resource_document_type_id,
      stepId: row.resource_step_id,
      paperId: row.resource_paper_id,
      name: row.resource_name,
      counterpartSiteId: row.resource_counterpart_site_id,
    },
    condition: row.condition,
    effect: row.effect,
    hardDeny: row.hard_deny,
    priority: row.priority,
    expiresAt: row.expires_at ? row.expires_at.toISOString() : null,
    origin: row.origin,
    note: row.note,
  };
}

/** Reads rules. The rules table is the only source of a permission decision. */
export class RuleRepository {
  /**
   * Every rule that is about this person: on them, on a role they hold, on their department, on a
   * factory they are in, or on everyone. An expired rule is read too, and the evaluation leaves it
   * out, so the why panel can say that a rule was there and had run out rather than stay silent.
   */
  async loadFor(db: Db, p: RulePrincipal): Promise<Rule[]> {
    const r = await db.query(
      `SELECT ${COLUMNS} FROM access_rules
        WHERE subject_kind = 'everyone'
           OR (subject_kind = 'person' AND subject_user_id = $1)
           OR (subject_kind = 'role' AND subject_role_code = ANY($2::text[]))
           OR (subject_kind = 'department' AND subject_department_id = $3)
           OR (subject_kind = 'factory' AND subject_site_id = ANY($4::uuid[]))`,
      [p.id, [...p.roles], p.departmentId, [...p.siteIds]],
    );
    return r.rows.map(toRule);
  }

  /** Every rule in the installation, for the rules screen and for the reconciliation tests. */
  async listAll(db: Db): Promise<Rule[]> {
    const r = await db.query(`SELECT ${COLUMNS} FROM access_rules ORDER BY code`);
    return r.rows.map(toRule);
  }

  /** The rules written on one account, generated or manual. */
  async listForPerson(db: Db, userId: string): Promise<Rule[]> {
    const r = await db.query(`SELECT ${COLUMNS} FROM access_rules WHERE subject_user_id = $1 ORDER BY code`, [userId]);
    return r.rows.map(toRule);
  }
}
