import { notFound } from '../../shared/errors.js';
import { canView, type Principal } from '../../domain/authorization.js';
import { ACTIONS, actionMap } from '../../domain/rules/actions.js';
import { type Condition } from '../../domain/rules/condition.js';
import { evaluateRules, type AccessDecision, type RuleExplanation } from '../../domain/rules/evaluate.js';
import { type ResourceKind, type RuleEffect, type SubjectKind } from '../../domain/rules/rule.js';
import { withTransaction } from '../../infrastructure/db/pool.js';
import { RulesService } from './rules-service.js';
import { snapshotOfRow, snapshotOfInput, ruleSnapshotOfRow, ruleSnapshotOfColumns, ruleBaseOfRow } from './rule-snapshots.js';
import type pg from 'pg';
import { PrivilegeOutcomeStatus } from '../privilege-outcome.js';

export const __RulesService_whoOnPaper: RulesService['whoOnPaper'] = async function(this: RulesService, p: Principal, documentId: string) {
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
  };

export const __RulesService_whoFor: RulesService['whoFor'] = async function(this: RulesService, p: Principal, userId: string) {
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
  };

export const __RulesService_update: RulesService['update'] = async function(this: RulesService, p: Principal, id: string, input: RuleInput) {
    this.assertWriter(p);
    const after = ruleSnapshotOfColumns(this.normalise(input));
    return withTransaction(this.pool, async (tx) => {
      const row = await this.loadManualRow(tx, id);
      const before = ruleSnapshotOfRow(row);
      const pending = await this.gate(tx, p, 'update', id, before, after, { operation: 'update', ruleId: id, input }, ruleBaseOfRow(row));
      if (pending) return pending;
      await this.applyUpdate(tx, p, id, input, row);
      await this.assertCheckerSurvives(tx, before, after);
      return { status: PrivilegeOutcomeStatus.Applied, id };
    });
  };

export const __RulesService_applyUpdate: RulesService['applyUpdate'] = async function(this: RulesService, tx: pg.PoolClient, p: Principal, id: string, input: RuleInput, knownRow?: {[key: string]: unknown}) {
    this.assertWriter(p);
    const columns = this.normalise(input);
    {
      const row = knownRow ?? (await this.loadManualRow(tx, id));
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
    }
  };

export type RuleChangeOutcome =
  | { status: typeof PrivilegeOutcomeStatus.Applied; id?: string; code?: string }
  | { status: typeof PrivilegeOutcomeStatus.Pending; privilegeChangeRequestId: string; classification: string; reasons: readonly string[]; selfBenefit: boolean; lockoutRisk: boolean };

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
