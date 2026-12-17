import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { invalid, notFound } from '../shared/errors.js';
import { can, capabilityRefusal } from '../domain/capabilities.js';
import { canView, type Principal } from '../domain/authorization.js';
import { ACTIONS, actionMap, isKnownAction, verbOf } from '../domain/rules/actions.js';
import { conditionSchema, type Condition, type PaperFacts } from '../domain/rules/condition.js';
import { evaluateRules, explainDecision, type AccessDecision, type RuleExplanation } from '../domain/rules/evaluate.js';
import { compareRules, type ResourceKind, type Rule, type RuleEffect, type SubjectKind } from '../domain/rules/rule.js';
import { withTransaction } from '../infrastructure/db/pool.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { RuleRepository } from '../infrastructure/repositories/rule-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';

export interface RuleInput {
  readonly subject: { kind: SubjectKind; userId?: string | null; roleCode?: string | null; siteId?: string | null; departmentId?: string | null };
  readonly action: string;
  readonly resource: {
    kind: ResourceKind;
    siteId?: string | null;
    departmentId?: string | null;
    documentTypeId?: string | null;
    stepId?: string | null;
    paperId?: string | null;
    name?: string | null;
    counterpartSiteId?: string | null;
  };
  readonly condition?: Condition | null;
  readonly effect: RuleEffect;
  readonly hardDeny?: boolean;
  readonly priority?: number;
  readonly expiresAt?: string | null;
  readonly note?: string | null;
}

export interface RuleView {
  readonly id: string;
  readonly code: string;
  readonly subject: RuleInput['subject'];
  readonly action: string;
  readonly verb: string;
  readonly resource: RuleInput['resource'];
  readonly condition: Condition | null;
  readonly effect: RuleEffect;
  readonly hardDeny: boolean;
  readonly priority: number;
  readonly expiresAt: string | null;
  readonly origin: 'generated' | 'manual';
  readonly note: string | null;
}

export interface HistoryEntry {
  readonly at: string;
  readonly actorName: string | null;
  readonly action: string;
  readonly before: unknown;
  readonly after: unknown;
}

export interface WhyRow {
  readonly action: string;
  readonly verb: string;
  readonly allowed: boolean;
  readonly reason: AccessDecision['reason'];
  readonly decidedBy: string | null;
  readonly rules: readonly RuleExplanation[];
  readonly expired: readonly string[];
}

export interface PersonAccessRow {
  readonly action: string;
  readonly verb: string;
  readonly allowed: boolean;
  readonly ruleCode: string | null;
  readonly hardDeny: boolean;
}

/**
 * The rules screen's own service: the rules themselves, the change log, the why panel and the two
 * who-can-do-what views. Reading needs access.rules.view, writing needs access.rules.manage, and
 * every write is recorded in the audit log with who did it and when.
 */
export class RulesService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly audit: AuditRepository,
    private readonly rules: RuleRepository,
    private readonly users: UserRepository,
  ) {}

  async list(p: Principal): Promise<{ rules: RuleView[]; actions: { code: string; verb: string; area: string; description: string }[] }> {
    this.assertReader(p);
    const rules = (await this.rules.listAll(this.pool)).map(toView).sort(compareViews);
    return { rules, actions: ACTIONS.map((a) => ({ code: a.code, verb: a.verb, area: a.area, description: a.description })) };
  }

  /** The stages a rule can be about, so a person can name one on the screen. */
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

  async create(p: Principal, input: RuleInput): Promise<{ id: string; code: string }> {
    this.assertWriter(p);
    const columns = this.normalise(input);
    const code = `manual:${columns.action}:${columns.subject_kind}:${randomUUID().slice(0, 8)}`;
    return withTransaction(this.pool, async (tx) => {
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
    });
  }

  async update(p: Principal, id: string, input: RuleInput): Promise<void> {
    this.assertWriter(p);
    const columns = this.normalise(input);
    await withTransaction(this.pool, async (tx) => {
      const current = await tx.query(`SELECT * FROM access_rules WHERE id = $1`, [id]);
      const row = current.rows[0];
      if (!row) throw notFound('Rule not found');
      if (row.origin === 'generated') throw invalid('That rule is written from the access screen; change it there');
      await tx.query(
        `UPDATE access_rules SET subject_kind=$2, subject_user_id=$3, subject_role_code=$4, subject_site_id=$5, subject_department_id=$6,
           action=$7, resource_kind=$8, resource_site_id=$9, resource_department_id=$10, resource_document_type_id=$11,
           resource_step_id=$12, resource_paper_id=$13, resource_name=$14, resource_counterpart_site_id=$15, condition=$16,
           effect=$17, hard_deny=$18, priority=$19, expires_at=$20, note=$21, updated_at=now()
         WHERE id = $1`,
        [
          id, columns.subject_kind, columns.subject_user_id, columns.subject_role_code, columns.subject_site_id, columns.subject_department_id,
          columns.action, columns.resource_kind, columns.resource_site_id, columns.resource_department_id, columns.resource_document_type_id,
          columns.resource_step_id, columns.resource_paper_id, columns.resource_name, columns.resource_counterpart_site_id,
          columns.condition === null ? null : JSON.stringify(columns.condition),
          columns.effect, columns.hard_deny, columns.priority, columns.expires_at, columns.note,
        ],
      );
      await this.audit.append(tx, {
        actorId: p.id, entity: 'access_rule', entityId: id, action: 'update',
        before: snapshotOfRow(row),
        after: snapshotOfInput(row.code as string, input),
      });
    });
  }

  /** Removing a rule is recorded too: a permissions system nobody can audit is not one. */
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

  /** Who changed which rule and when, newest first. */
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

  /**
   * Why: for this person, on this paper, every rule that applied in order, which one decided, and -
   * when nothing allowed the action - that no rule allowed it, in words rather than an empty list.
   */
  async why(p: Principal, input: { userId: string; documentId?: string | null; action?: string | null }): Promise<{
    person: { id: string; name: string; roles: string[] };
    paper: { id: string; number: string | null; typeCode: string; siteCode: string } | null;
    rows: WhyRow[];
  }> {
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
  }

  /** Who can do what, for one person: every action, allowed or refused, with the rule that decided. */
  async whoFor(p: Principal, userId: string): Promise<{ person: { id: string; name: string; roles: string[]; siteCodes: string[] }; rows: PersonAccessRow[] }> {
    this.assertReader(p);
    const principal = await this.principalOf(userId);
    const rules = await this.rules.loadFor(this.pool, principal);
    const now = new Date().toISOString();
    // A grant can be held at one factory, so each action is asked everywhere and then factory by
    // factory: the person may do it if any of their factories allows it, and the row names the rule.
    const rows: PersonAccessRow[] = ACTIONS.map((action) => {
      const everywhere = evaluateRules(principal, { action: action.code, now }, rules);
      if (everywhere.allowed || principal.siteIds.length === 0) {
        return { action: action.code, verb: action.verb, allowed: everywhere.allowed, ruleCode: everywhere.decidedBy?.code ?? null, hardDeny: everywhere.decidedBy?.hardDeny ?? false };
      }
      for (const siteId of principal.siteIds) {
        const atSite = evaluateRules(principal, { action: action.code, resource: { siteId }, now }, rules);
        if (atSite.allowed) return { action: action.code, verb: action.verb, allowed: true, ruleCode: atSite.decidedBy?.code ?? null, hardDeny: atSite.decidedBy?.hardDeny ?? false };
      }
      const first = evaluateRules(principal, { action: action.code, resource: { siteId: principal.siteIds[0] as string }, now }, rules);
      return { action: action.code, verb: action.verb, allowed: false, ruleCode: first.decidedBy?.code ?? null, hardDeny: first.decidedBy?.hardDeny ?? false };
    });
    const profile = await this.pool.query(
      `SELECT u.full_name, COALESCE(array_agg(r.code) FILTER (WHERE r.code IS NOT NULL), '{}') AS roles,
              COALESCE((SELECT array_agg(s.code ORDER BY s.code) FROM user_sites us JOIN sites s ON s.id = us.site_id WHERE us.user_id = u.id), '{}') AS site_codes
         FROM users u LEFT JOIN user_roles ur ON ur.user_id = u.id LEFT JOIN roles r ON r.id = ur.role_id
        WHERE u.id = $1 GROUP BY u.id, u.full_name`,
      [userId],
    );
    const who = profile.rows[0];
    if (!who) throw notFound('User not found');
    return { person: { id: userId, name: who.full_name as string, roles: who.roles as string[], siteCodes: who.site_codes as string[] }, rows };
  }

  /**
   * Who can do what, on one paper: every person in its factory and what they may do with it.
   * Opening the paper itself is still the visibility rule (a paper's own reader set), so it is
   * reported from that check and not from a rule.
   */
  async whoOnPaper(p: Principal, documentId: string): Promise<{
    paper: { id: string; number: string | null; siteCode: string; typeCode: string; status: string; amount: number | null };
    people: { id: string; name: string; roles: string[]; mayOpen: boolean; actions: PersonAccessRow[] }[];
  }> {
    this.assertReader(p);
    const paper = await this.paperFacts(documentId);
    const people = await this.pool.query(
      `SELECT u.id, u.full_name, COALESCE(array_agg(r.code) FILTER (WHERE r.code IS NOT NULL), '{}') AS roles
         FROM users u
         LEFT JOIN user_roles ur ON ur.user_id = u.id LEFT JOIN roles r ON r.id = ur.role_id
        WHERE u.status = 'active' AND (u.department_id IN (SELECT id FROM departments WHERE site_id = $1)
              OR EXISTS (SELECT 1 FROM user_sites us WHERE us.user_id = u.id AND us.site_id = $1))
        GROUP BY u.id, u.full_name ORDER BY u.full_name LIMIT 200`,
      [paper.siteId],
    );
    const now = new Date().toISOString();
    const out: { id: string; name: string; roles: string[]; mayOpen: boolean; actions: PersonAccessRow[] }[] = [];
    for (const row of people.rows) {
      const principal = await this.principalOf(row.id as string);
      const rules = await this.rules.loadFor(this.pool, principal);
      const resource = { siteId: paper.siteId, departmentId: paper.departmentId, documentTypeId: paper.documentTypeId, paperId: paper.id };
      const actions = ['documents.approve', 'documents.viewAmount', 'documents.editField', 'documents.exportPdf', 'papers.print'].map((action) => {
        const decision = evaluateRules(principal, { action, resource, paper, now }, rules);
        return { action, verb: actionMap.get(action)?.verb ?? 'view', allowed: decision.allowed, ruleCode: decision.decidedBy?.code ?? null, hardDeny: decision.decidedBy?.hardDeny ?? false };
      });
      out.push({ id: row.id as string, name: row.full_name as string, roles: row.roles as string[], mayOpen: canView(principal, paper), actions });
    }
    return {
      paper: {
        id: paper.id,
        number: await this.paperNumber(paper.id),
        siteCode: await this.siteCode(paper.siteId),
        typeCode: await this.typeCode(paper.documentTypeId),
        status: paper.status,
        amount: paper.amount,
      },
      people: out,
    };
  }

  private assertReader(p: Principal): void {
    if (!can(p, 'access.rules.view')) throw capabilityRefusal(p, 'access.rules.view', 'The rules screen is not open to your account');
  }

  private assertWriter(p: Principal): void {
    if (!can(p, 'access.rules.manage')) throw capabilityRefusal(p, 'access.rules.manage', 'Changing rules is not open to your account');
  }

  private async principalOf(userId: string): Promise<Principal> {
    const p = await this.users.loadPrincipal(this.pool, userId);
    if (!p) throw notFound('User not found');
    return p;
  }

  private async paperFacts(documentId: string): Promise<PaperFacts & { status: string }> {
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

  private async paperNumber(id: string): Promise<string | null> {
    const r = await this.pool.query('SELECT number FROM documents WHERE id = $1', [id]);
    return (r.rows[0]?.number as string | undefined) ?? null;
  }

  private async typeCode(id: string): Promise<string> {
    const r = await this.pool.query('SELECT code FROM document_types WHERE id = $1', [id]);
    return (r.rows[0]?.code as string | undefined) ?? '?';
  }

  private async siteCode(id: string): Promise<string> {
    const r = await this.pool.query('SELECT code FROM sites WHERE id = $1', [id]);
    return (r.rows[0]?.code as string | undefined) ?? '?';
  }

  /** Checks one submitted rule and returns it in column shape. */
  private normalise(input: RuleInput): {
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
  } {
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
  }
}

/**
 * A rule exactly as it stood, kept in the change log. The log is the only place a removed rule
 * survives, so it has to hold enough to say the rule in words after it is gone: who, what it
 * covers, what it did and when.
 */
function snapshotOfInput(code: string, input: RuleInput): Record<string, unknown> {
  return {
    code,
    subject: input.subject,
    action: input.action,
    resource: input.resource,
    condition: input.condition ?? null,
    effect: input.effect,
    hardDeny: input.hardDeny ?? false,
    priority: input.priority ?? 0,
    expiresAt: input.expiresAt ?? null,
  };
}

function snapshotOfRow(row: Record<string, unknown>): Record<string, unknown> {
  return {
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
    condition: row.condition ?? null,
    effect: row.effect,
    hardDeny: row.hard_deny,
    priority: row.priority,
    expiresAt: row.expires_at,
  };
}

function toView(rule: Rule): RuleView {
  return {
    id: rule.id,
    code: rule.code,
    subject: {
      kind: rule.subject.kind,
      userId: rule.subject.userId,
      roleCode: rule.subject.roleCode,
      siteId: rule.subject.siteId,
      departmentId: rule.subject.departmentId,
    },
    action: rule.action,
    verb: rule.action === '*' ? 'any' : (actionMap.get(rule.action)?.verb ?? 'view'),
    resource: {
      kind: rule.resource.kind,
      siteId: rule.resource.siteId,
      departmentId: rule.resource.departmentId,
      documentTypeId: rule.resource.documentTypeId,
      stepId: rule.resource.stepId,
      paperId: rule.resource.paperId,
      name: rule.resource.name,
      counterpartSiteId: rule.resource.counterpartSiteId,
    },
    condition: rule.condition,
    effect: rule.effect,
    hardDeny: rule.hardDeny,
    priority: rule.priority,
    expiresAt: rule.expiresAt,
    origin: rule.origin,
    note: rule.note,
  };
}

/** The order the screen shows: hard denies first, then the documented precedence, then by code. */
function compareViews(a: RuleView, b: RuleView): number {
  if (a.hardDeny !== b.hardDeny) return a.hardDeny ? -1 : 1;
  const byAction = a.action.localeCompare(b.action);
  if (byAction !== 0) return byAction;
  return a.code.localeCompare(b.code);
}

export { compareRules, verbOf };
