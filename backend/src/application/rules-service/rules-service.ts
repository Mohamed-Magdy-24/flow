import { __RulesService_normalise as __delegate_RulesService_normalise, __RulesService_create as __delegate_RulesService_create, __RulesService_applyCreate as __delegate_RulesService_applyCreate, __RulesService_why as __delegate_RulesService_why } from './creation-and-explanation.js';
import { __RulesService_whoOnPaper as __delegate_RulesService_whoOnPaper, __RulesService_whoFor as __delegate_RulesService_whoFor, __RulesService_update as __delegate_RulesService_update, __RulesService_applyUpdate as __delegate_RulesService_applyUpdate } from './access-questions-and-update.js';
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
import type { RuleView, HistoryEntry, RuleInput, WhyRow, PersonAccessRow, RuleChangeOutcome } from './access-questions-and-update.js';
import { toView, compareViews, snapshotOfRow, ruleSnapshotOfRow, ruleBaseOfRow } from './rule-snapshots.js';
import { classifyPrivilegeChange, CHECKER_CAPABILITIES, type RuleSnapshot } from '../../domain/privilege-change/classify.js';
import type { PrivilegeApplier, PrivilegeChangeService } from '../privilege-change-service.js';
import type { PrivilegeChangeRow } from '../../infrastructure/repositories/privilege-change-repository.js';
import { PrivilegeOutcomeStatus } from '../privilege-outcome.js';

export class RulesService {
constructor(
     readonly pool: pg.Pool,
     readonly audit: AuditRepository,
     readonly rules: RuleRepository,
     readonly users: UserRepository,
     readonly privilege: PrivilegeChangeService,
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
async remove(p: Principal, id: string): Promise<RuleChangeOutcome> {
    this.assertWriter(p);
    return withTransaction(this.pool, async (tx) => {
      const row = await this.loadManualRow(tx, id);
      const pending = await this.gate(tx, p, 'delete', id, ruleSnapshotOfRow(row), null, { operation: 'delete', ruleId: id }, ruleBaseOfRow(row));
      if (pending) return pending;
      await this.applyRemove(tx, p, id, row);
      await this.assertCheckerSurvives(tx, ruleSnapshotOfRow(row), null);
      return { status: PrivilegeOutcomeStatus.Applied, id };
    });
  }
 async loadManualRow(tx: pg.PoolClient, id: string): Promise<{[key: string]: unknown}> {
    const current = await tx.query(`SELECT * FROM access_rules WHERE id = $1 FOR UPDATE`, [id]);
    const row = current.rows[0] as {[key: string]: unknown} | undefined;
    if (!row) throw notFound('Rule not found');
    if (row.origin === 'generated') throw invalid('That rule is written from the access screen; change it there');
    return row;
  }
 async applyRemove(tx: pg.PoolClient, p: Principal, id: string, row?: {[key: string]: unknown}): Promise<void> {
    this.assertWriter(p);
    const current = row ?? (await this.loadManualRow(tx, id));
    await tx.query('DELETE FROM access_rules WHERE id = $1', [id]);
    await this.audit.append(tx, { actorId: p.id, entity: 'access_rule', entityId: id, action: 'delete', before: snapshotOfRow(current), after: null });
  }
 /** Maker-checker gate: expansion/unclassifiable waits; restrictive/neutral proceeds (null). */
 async gate(tx: pg.PoolClient, p: Principal, operation: string, targetId: string | null, before: RuleSnapshot | null, after: RuleSnapshot | null, payload: {[key: string]: unknown}, baseSnapshot: unknown): Promise<RuleChangeOutcome | null> {
    const classification = classifyPrivilegeChange({ kind: 'rules', makerId: p.id, makerRoles: p.roles, makerSiteIds: p.siteIds, makerDepartmentId: p.departmentId, before, after });
    if (classification.decision === 'immediate') return null;
    const subject = (after ?? before)!.subject;
    const requestId = await this.privilege.proposeTx(tx, { kind: 'rules', operation, makerId: p.id, targetId, classification, payload, baseSnapshot, beneficiaryUserId: classification.beneficiaryUserIds[0] ?? null, subject: { kind: subject.kind, userId: subject.userId, roleCode: subject.roleCode, siteId: subject.siteId, departmentId: subject.departmentId } });
    return { status: PrivilegeOutcomeStatus.Pending, privilegeChangeRequestId: requestId, classification: classification.classification, reasons: classification.reasons, selfBenefit: classification.selfBenefit, lockoutRisk: classification.lockoutRisk };
  }
 async assertCheckerSurvives(tx: pg.PoolClient, before: RuleSnapshot | null, after: RuleSnapshot | null): Promise<void> {
    const touches = [before, after].some((r) => r && (r.action === '*' || CHECKER_CAPABILITIES.includes(r.action)));
    if (touches) await this.privilege.assertCheckerSurvives(tx, ['access.rules.manage']);
  }
 /** How an approved rules proposal lands: fresh checker, base re-read, apply as maker. */
 privilegeApplier(): PrivilegeApplier {
    return {
      checkerCapabilities: () => ['access.rules.manage'],
      assertChecker: async (_tx, checker) => { this.assertWriter(checker); },
      currentBase: async (tx, row: PrivilegeChangeRow) => {
        if (row.operation === 'create') return null;
        const r = await tx.query(`SELECT * FROM access_rules WHERE id = $1 FOR UPDATE`, [row.targetId]);
        return r.rows[0] ? ruleBaseOfRow(r.rows[0]) : { missing: row.targetId };
      },
      apply: async (tx, maker, row: PrivilegeChangeRow) => {
        const payload = row.payload as { operation: string; ruleId?: string; input?: RuleInput };
        if (payload.operation === 'create') return this.applyCreate(tx, maker, payload.input!);
        if (payload.operation === 'update') { await this.applyUpdate(tx, maker, payload.ruleId!, payload.input!); return { id: payload.ruleId }; }
        await this.applyRemove(tx, maker, payload.ruleId!);
        return { id: payload.ruleId };
      },
    };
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
    return { id: row.id, siteId: row.site_id, departmentId: row.department_id, documentTypeId: row.doc_type_id, status: row.status, creatorId: row.creator_id, amount: row.amount === null ? null : Number(row.amount), stepNo: row.current_step };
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
  create(p: Principal, input: RuleInput): Promise<RuleChangeOutcome> { return __delegate_RulesService_create.call(this, p, input); }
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
  update(p: Principal, id: string, input: RuleInput): Promise<RuleChangeOutcome> { return __delegate_RulesService_update.call(this, p, id, input); }
  applyCreate(tx: pg.PoolClient, p: Principal, input: RuleInput): Promise<{ id: string; code: string }> { return __delegate_RulesService_applyCreate.call(this, tx, p, input); }
  applyUpdate(tx: pg.PoolClient, p: Principal, id: string, input: RuleInput, knownRow?: {[key: string]: unknown}): Promise<void> { return __delegate_RulesService_applyUpdate.call(this, tx, p, id, input, knownRow); }
}

