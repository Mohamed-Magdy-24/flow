import { randomUUID } from 'node:crypto';
import { invalid, notFound } from '../../shared/errors.js';
import { type Principal } from '../../domain/authorization.js';
import { ACTIONS, actionMap, isKnownAction } from '../../domain/rules/actions.js';
import { conditionSchema } from '../../domain/rules/condition.js';
import { evaluateRules, explainDecision } from '../../domain/rules/evaluate.js';
import { type ResourceKind, type SubjectKind } from '../../domain/rules/rule.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { RulesService } from './rules-service.js';
import type { RuleInput, WhyRow } from './access-questions-and-update.js';
import { snapshotOfInput, ruleSnapshotOfColumns } from './rule-snapshots.js';
import type pg from 'pg';
import { PrivilegeOutcomeStatus } from '../privilege-outcome.js';

export const __RulesService_normalise: RulesService['normalise'] = function(this: RulesService, input: RuleInput) {
    const { subject, resource } = input;
    if (input.action !== '*' && !isKnownAction(input.action)) throw invalid('Unknown action', { action: 'unknown' });
    if (input.effect !== 'allow' && input.effect !== 'deny') throw invalid('Effect must be allow or deny', { effect: 'unknown' });
    // A deny means deny: unless the caller explicitly asks for the softer kind, a deny is one no
    // rule can override. The screen offers the soft kind as its own choice, labelled as such.
    const hardDeny = input.hardDeny ?? input.effect === 'deny';
    if (hardDeny && input.effect !== 'deny') throw invalid('A hard deny is always a deny', { hardDeny: 'effect' });
    const needs: Record<SubjectKind, keyof RuleInput['subject'] | null> = { person: 'userId', role: 'roleCode', department: 'departmentId', factory: 'siteId', everyone: null };
    const needed = needs[subject.kind];
    if (!needed) {
      if (subject.userId || subject.roleCode || subject.siteId || subject.departmentId) throw invalid('A rule on everyone names nobody', { subject: 'shape' });
    } else if (!subject[needed]) throw invalid('The subject is missing', { subject: 'shape' });
    const resourceNeeds: Partial<Record<ResourceKind, keyof RuleInput['resource']>> = {
      factory: 'siteId', department: 'departmentId', documentType: 'documentTypeId', step: 'stepId', paper: 'paperId',
      field: 'name', report: 'name', screen: 'name', route: 'siteId',
    };
    if (input.effect === 'allow' && input.action === 'documents.create' && resource.kind !== 'documentType') {
      throw invalid('Creating a document must name its type: a rule that grants create without naming a type grants nothing.', { resource: 'documentType' });
    }
    const resourceNeeded = resourceNeeds[resource.kind];
    if (resourceNeeded && !resource[resourceNeeded]) throw invalid('The resource is missing', { resource: 'shape' });
    if (resource.kind === 'route' && (!resource.counterpartSiteId || resource.counterpartSiteId === resource.siteId)) {
      throw invalid('A route names two different factories', { resource: 'route' });
    }
    const condition = input.condition ?? null;
    if (condition !== null) {
      const parsed = conditionSchema.safeParse(condition);
      if (!parsed.success) throw invalid('That condition cannot be read', { condition: 'invalid' });
    }
    if (input.expiresAt && Number.isNaN(Date.parse(input.expiresAt))) throw invalid('Expiry must be a time', { expiresAt: 'invalid' });
    if (input.expiresAt && Date.parse(input.expiresAt) <= Date.now()) throw invalid('Expiry must be in the future', { expiresAt: 'past' });
    const single = (kind: ResourceKind, key: keyof RuleInput['resource']) => (resource.kind === kind ? (resource[key] ?? null) : null);
    return {
      subject_kind: subject.kind,
      subject_user_id: subject.kind === 'person' ? (subject.userId ?? null) : null,
      subject_role_code: subject.kind === 'role' ? (subject.roleCode ?? null) : null,
      subject_site_id: subject.kind === 'factory' ? (subject.siteId ?? null) : null,
      subject_department_id: subject.kind === 'department' ? (subject.departmentId ?? null) : null,
      action: input.action,
      resource_kind: resource.kind,
      resource_site_id: single('factory', 'siteId') ?? single('route', 'siteId'),
      resource_department_id: single('department', 'departmentId'),
      resource_document_type_id: single('documentType', 'documentTypeId'),
      resource_step_id: single('step', 'stepId'),
      resource_paper_id: single('paper', 'paperId'),
      resource_name: single('field', 'name') ?? single('report', 'name') ?? single('screen', 'name'),
      resource_counterpart_site_id: single('route', 'counterpartSiteId'),
      condition,
      effect: input.effect,
      hard_deny: hardDeny,
      priority: input.priority ?? 0,
      expires_at: input.expiresAt ?? null,
      note: input.note ?? null,
    };
  };

async function assertNoTwin(tx: pg.PoolClient, columns: ReturnType<RulesService['normalise']>): Promise<void> {
    const twin = await tx.query(
      `SELECT code FROM access_rules
        WHERE subject_kind = $1 AND subject_user_id IS NOT DISTINCT FROM $2 AND subject_role_code IS NOT DISTINCT FROM $3
          AND subject_site_id IS NOT DISTINCT FROM $4 AND subject_department_id IS NOT DISTINCT FROM $5
          AND action = $6 AND resource_kind = $7 AND resource_site_id IS NOT DISTINCT FROM $8
          AND resource_department_id IS NOT DISTINCT FROM $9 AND resource_document_type_id IS NOT DISTINCT FROM $10
          AND resource_step_id IS NOT DISTINCT FROM $11 AND resource_paper_id IS NOT DISTINCT FROM $12
          AND resource_name IS NOT DISTINCT FROM $13 AND resource_counterpart_site_id IS NOT DISTINCT FROM $14
          AND condition IS NOT DISTINCT FROM $15::jsonb AND effect = $16 AND hard_deny = $17
        LIMIT 1`,
      [
        columns.subject_kind, columns.subject_user_id, columns.subject_role_code, columns.subject_site_id, columns.subject_department_id,
        columns.action, columns.resource_kind, columns.resource_site_id, columns.resource_department_id, columns.resource_document_type_id,
        columns.resource_step_id, columns.resource_paper_id, columns.resource_name, columns.resource_counterpart_site_id,
        columns.condition === null ? null : JSON.stringify(columns.condition),
        columns.effect, columns.hard_deny,
      ],
    );
    if (twin.rows.length > 0) throw invalid('A rule like this already exists');
}

export const __RulesService_create: RulesService['create'] = async function(this: RulesService, p: Principal, input: RuleInput) {
    this.assertWriter(p);
    const after = ruleSnapshotOfColumns(this.normalise(input));
    return withTransaction(this.pool, async (tx) => {
      const pending = await this.gate(tx, p, 'create', null, null, after, { operation: 'create', input }, null);
      if (pending) {
        // Refuse a duplicate now, not at approval; throwing rolls the proposal back.
        await assertNoTwin(tx, this.normalise(input));
        return pending;
      }
      const created = await this.applyCreate(tx, p, input);
      await this.assertCheckerSurvives(tx, null, after);
      return { status: PrivilegeOutcomeStatus.Applied, ...created };
    });
  };

export const __RulesService_applyCreate: RulesService['applyCreate'] = async function(this: RulesService, tx: pg.PoolClient, p: Principal, input: RuleInput) {
    this.assertWriter(p);
    const columns = this.normalise(input);
    const code = `manual:${columns.action}:${columns.subject_kind}:${randomUUID().slice(0, 8)}`;
    {
      await assertNoTwin(tx, columns);
      const r = await tx.query(
        `INSERT INTO access_rules (code, subject_kind, subject_user_id, subject_role_code, subject_site_id, subject_department_id,
           action, resource_kind, resource_site_id, resource_department_id, resource_document_type_id, resource_step_id,
           resource_paper_id, resource_name, resource_counterpart_site_id, condition, effect, hard_deny, priority, expires_at,
           origin, note, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,'manual',$21,$22)
         RETURNING id`,
        [
          code, columns.subject_kind, columns.subject_user_id, columns.subject_role_code, columns.subject_site_id, columns.subject_department_id,
          columns.action, columns.resource_kind, columns.resource_site_id, columns.resource_department_id, columns.resource_document_type_id,
          columns.resource_step_id, columns.resource_paper_id, columns.resource_name, columns.resource_counterpart_site_id,
          columns.condition === null ? null : JSON.stringify(columns.condition),
          columns.effect, columns.hard_deny, columns.priority, columns.expires_at, columns.note, p.id,
        ],
      );
      const id = r.rows[0].id as string;
      await this.audit.append(tx, { actorId: p.id, entity: 'access_rule', entityId: id, action: 'create', before: null, after: snapshotOfInput(code, input) });
      return { id, code };
    }
  };

export const __RulesService_why: RulesService['why'] = async function(this: RulesService, p: Principal, input: { userId: string; documentId?: string | null; action?: string | null }) {
    this.assertReader(p);
    const person = await this.pool.query(
      `SELECT u.id, u.full_name, COALESCE(array_agg(r.code) FILTER (WHERE r.code IS NOT NULL), '{}') AS roles
         FROM users u LEFT JOIN user_roles ur ON ur.user_id = u.id LEFT JOIN roles r ON r.id = ur.role_id
        WHERE u.id = $1 GROUP BY u.id, u.full_name`,
      [input.userId],
    );
    const who = person.rows[0];
    if (!who) throw notFound('User not found');
    const principal = await this.principalOf(input.userId);
    const paper = input.documentId ? await this.paperFacts(input.documentId) : null;
    const actions = input.action ? [input.action] : ACTIONS.map((a) => a.code);
    for (const action of actions) if (!isKnownAction(action)) throw invalid('Unknown action', { action: 'unknown' });
    const rules = await this.rules.loadFor(this.pool, principal);
    const now = new Date().toISOString();
    const rows: WhyRow[] = actions.map((action) => {
      const decision = evaluateRules(
        principal,
        { action, resource: paper ? { siteId: paper.siteId, departmentId: paper.departmentId, documentTypeId: paper.documentTypeId, paperId: paper.id } : {}, paper, now },
        rules,
      );
      return {
        action,
        verb: actionMap.get(action)?.verb ?? 'view',
        allowed: decision.allowed,
        reason: decision.reason,
        decidedBy: decision.decidedBy?.code ?? null,
        rules: explainDecision(decision),
        expired: decision.expired.map((r) => r.code),
      };
    });
    return {
      person: { id: who.id as string, name: who.full_name as string, roles: who.roles as string[] },
      paper: paper ? { id: paper.id, number: (await this.paperNumber(paper.id)) ?? null, typeCode: await this.typeCode(paper.documentTypeId), siteCode: await this.siteCode(paper.siteId) } : null,
      rows,
    };
  };
