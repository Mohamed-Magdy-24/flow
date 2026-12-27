import { __RulesService_normalise as __delegate_RulesService_normalise, __RulesService_create as __delegate_RulesService_create, __RulesService_why as __delegate_RulesService_why } from './part_1.js';
import { __RulesService_whoOnPaper as __delegate_RulesService_whoOnPaper, __RulesService_whoFor as __delegate_RulesService_whoFor, __RulesService_update as __delegate_RulesService_update } from './part_2.js';
import type pg from 'pg';
import { invalid, notFound } from '../../shared/errors.js';
import { can, capabilityRefusal } from '../../domain/capabilities.js';
import { type Principal } from '../../domain/authorization.js';
import { ACTIONS } from '../../domain/rules/actions.js';
import { type Condition, type PaperFacts } from '../../domain/rules/condition.js';
import { type ResourceKind, type RuleEffect, type SubjectKind } from '../../domain/rules/rule.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { RuleRepository } from '../../infrastructure/repositories/rule-repository.js';
import type { UserRepository } from '../../infrastructure/repositories/user-repository.js';
import type { RuleView, HistoryEntry, RuleInput, WhyRow, PersonAccessRow } from './part_2.js';
import { toView, compareViews, snapshotOfRow } from './part_3.js';

export class RulesService {
constructor(
     readonly pool: pg.Pool,
     readonly audit: AuditRepository,
     readonly rules: RuleRepository,
     readonly users: UserRepository,
  ) {}
async list(p: Principal): Promise<{ rules: RuleView[]; actions: { code: string; verb: string; area: string; description: string }[] }> {
    this.assertReader(p);
    const rules = (await this.rules.listAll(this.pool)).map(toView).sort(compareViews);
    return { rules, actions: ACTIONS.map((a) => ({ code: a.code, verb: a.verb, area: a.area, description: a.description })) };
  }
async stages(p: Principal): Promise<{ id: string; label: string; cycle: string; stepNo: number; roleCode: string; typeCodes: string[] }[]> {
    this.assertReader(p);
    const r = await this.pool.query(
      `SELECT ws.id, ws.step_no, ws.role_code, au.full_name AS assignee_name, w.code AS cycle,
              COALESCE(array_agg(t.code ORDER BY t.code) FILTER (WHERE t.code IS NOT NULL), '{}') AS type_codes
         FROM workflow_steps ws
         JOIN workflows w ON w.id = ws.workflow_id
         LEFT JOIN document_types t ON t.workflow_id = w.id
         LEFT JOIN users au ON au.id = ws.assignee_user_id
        GROUP BY ws.id, ws.step_no, ws.role_code, au.full_name, w.code
        ORDER BY w.code, ws.step_no`,
    );
    return r.rows.map((x) => ({
      id: x.id as string,
      cycle: x.cycle as string,
      stepNo: x.step_no as number,
      roleCode: (x.role_code as string | null) ?? '',
      typeCodes: x.type_codes as string[],
      label: `${(x.type_codes as string[]).join('/') || x.cycle} · stage ${x.step_no as number} · ${(x.role_code as string | null) ?? (x.assignee_name as string | null) ?? ''}`,
    }));
  }
async remove(p: Principal, id: string): Promise<void> {
    this.assertWriter(p);
    await withTransaction(this.pool, async (tx) => {
      const current = await tx.query(`SELECT * FROM access_rules WHERE id = $1`, [id]);
      const row = current.rows[0];
      if (!row) throw notFound('Rule not found');
      if (row.origin === 'generated') throw invalid('That rule is written from the access screen; change it there');
      await tx.query('DELETE FROM access_rules WHERE id = $1', [id]);
      await this.audit.append(tx, {
        actorId: p.id, entity: 'access_rule', entityId: id, action: 'delete',
        before: snapshotOfRow(row),
        after: null,
      });
    });
  }
async history(p: Principal, ruleCode?: string): Promise<HistoryEntry[]> {
    this.assertReader(p);
    const r = await this.pool.query(
      `SELECT a.at, a.action, a.before, a.after, u.full_name AS actor_name
         FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id
        WHERE a.entity = 'access_rule'
          AND ($1::text IS NULL OR a.after->>'code' = $1 OR a.before->>'code' = $1)
        ORDER BY a.seq DESC LIMIT 200`,
      [ruleCode ?? null],
    );
    return r.rows.map((x) => ({ at: (x.at as Date).toISOString(), actorName: x.actor_name as string | null, action: x.action as string, before: x.before, after: x.after }));
  }
 assertReader(p: Principal): void {
    if (!can(p, 'access.rules.view')) throw capabilityRefusal(p, 'access.rules.view', 'The rules screen is not open to your account');
  }
 assertWriter(p: Principal): void {
    if (!can(p, 'access.rules.manage')) throw capabilityRefusal(p, 'access.rules.manage', 'Changing rules is not open to your account');
  }
 async principalOf(userId: string): Promise<Principal> {
    const p = await this.users.loadPrincipal(this.pool, userId);
    if (!p) throw notFound('User not found');
    return p;
  }
 async paperFacts(documentId: string): Promise<PaperFacts & { status: string }> {
    const r = await this.pool.query(
      `SELECT id, site_id, department_id, doc_type_id, status, creator_id, amount, current_step FROM documents WHERE id = $1`,
      [documentId],
    );
    const row = r.rows[0];
    if (!row) throw notFound('Document not found');
    return {
      id: row.id,
      siteId: row.site_id,
      departmentId: row.department_id,
      documentTypeId: row.doc_type_id,
      status: row.status,
      creatorId: row.creator_id,
      amount: row.amount === null ? null : Number(row.amount),
      stepNo: row.current_step,
    };
  }
 async paperNumber(id: string): Promise<string | null> {
    const r = await this.pool.query('SELECT number FROM documents WHERE id = $1', [id]);
    return (r.rows[0]?.number as string | undefined) ?? null;
  }
 async typeCode(id: string): Promise<string> {
    const r = await this.pool.query('SELECT code FROM document_types WHERE id = $1', [id]);
    return (r.rows[0]?.code as string | undefined) ?? '?';
  }
 async siteCode(id: string): Promise<string> {
    const r = await this.pool.query('SELECT code FROM sites WHERE id = $1', [id]);
    return (r.rows[0]?.code as string | undefined) ?? '?';
  }

  normalise(input: RuleInput): {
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
    expires_at: string | null;
    note: string | null;
  } { return __delegate_RulesService_normalise.call(this, input); }
  create(p: Principal, input: RuleInput): Promise<{ id: string; code: string }> { return __delegate_RulesService_create.call(this, p, input); }
  why(p: Principal, input: { userId: string; documentId?: string | null; action?: string | null }): Promise<{
    person: { id: string; name: string; roles: string[] };
    paper: { id: string; number: string | null; typeCode: string; siteCode: string } | null;
    rows: WhyRow[];
  }> { return __delegate_RulesService_why.call(this, p, input); }
  whoOnPaper(p: Principal, documentId: string): Promise<{
    paper: { id: string; number: string | null; siteCode: string; typeCode: string; status: string; amount: number | null };
    people: { id: string; name: string; roles: string[]; mayOpen: boolean; actions: PersonAccessRow[] }[];
  }> { return __delegate_RulesService_whoOnPaper.call(this, p, documentId); }
  whoFor(p: Principal, userId: string): Promise<{ person: { id: string; name: string; roles: string[]; siteCodes: string[] }; rows: PersonAccessRow[] }> { return __delegate_RulesService_whoFor.call(this, p, userId); }
  update(p: Principal, id: string, input: RuleInput): Promise<void> { return __delegate_RulesService_update.call(this, p, id, input); }
}

