import { createHash, randomBytes } from 'node:crypto';
import type pg from 'pg';
import { z } from 'zod';
import { conflict, forbidden, invalid, notFound, tooBusy } from '../shared/errors.js';
import { can, canOnDocumentType } from '../domain/capabilities.js';
import type { Principal } from '../domain/authorization.js';
import {
  AUTOMATION_LIMITS,
  type AutomationReason,
} from '../domain/automation-policy.js';
import {
  isKnownFieldRef,
  parseDefinition,
  referencedFieldKeys,
  templatePaths,
  triggerOf,
  type AutomationDefinition,
  type DefinitionIssue,
} from '../domain/automation-definition.js';
import type { RunRow, VersionRow, WorkflowRow } from '../infrastructure/repositories/automation-repository.js';
import type { AutomationConfigStore } from './automation-ports.js';
import type { DocumentRepository } from '../infrastructure/repositories/document-repository.js';
import { canOpenDocument } from './document-visibility.js';
import { mayReadThroughAutomation } from '../domain/rules/fields.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { IntegrationSecret } from '../infrastructure/security/integration-secret.js';
import type { RateLimiter } from './ports.js';
import type { AutomationEngine } from './automation-engine.js';

export const workflowInput = z
  .object({
    nameEn: z.string().trim().min(1).max(120),
    nameAr: z.string().trim().min(1).max(120),
    siteId: z.string().uuid().nullable().optional(),
    ownerUserId: z.string().uuid(),
    actingUserId: z.string().uuid(),
  })
  .strict();

export const definitionInput = z.object({ definition: z.unknown() }).strict();
export const tokenLabelInput = z.object({ label: z.string().trim().min(1).max(80) }).strict();

export interface WorkflowHealth {
  ok: boolean;
  issues: { code: AutomationReason; detail: string }[];
}

/**
 * The configuration side of automations: the workflows, their versions, publishing, the webhook
 * tokens, and the read side of the runs. Publishing is where a definition is checked against the
 * installation's own data, so a workflow that names a type, a field, a stage, a role or an account
 * that does not exist is refused with the reason and the card that carries it.
 */
export class AutomationService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly repo: AutomationConfigStore,
    private readonly audit: AuditRepository,
    private readonly users: UserRepository,
    private readonly secrets: IntegrationSecret,
    private readonly engine: AutomationEngine,
    private readonly docs: DocumentRepository,
    private readonly throttle: RateLimiter,
    private readonly webhookMaxBytes: number,
  ) {}

  private require(p: Principal): void {
    if (!can(p, 'admin.automations')) throw forbidden('Only the CFO, GM or administrator can configure automations');
  }

  async overview(p: Principal) {
    this.require(p);
    return this.repo.overview(this.pool);
  }

  async list(p: Principal) {
    this.require(p);
    const workflows = await this.repo.listWorkflows(this.pool);
    const stats = await this.repo.workflowStats(this.pool, workflows.map((w) => w.id));
    const out = [];
    for (const workflow of workflows) {
      const version = workflow.currentVersionId ? await this.repo.version(this.pool, workflow.currentVersionId) : null;
      const health = await this.health(workflow, version);
      out.push({
        ...shape(workflow),
        version: version ? { id: version.id, versionNo: version.versionNo, publishedAt: version.publishedAt } : null,
        trigger: version ? triggerSummary(version) : null,
        health,
        stats: stats.get(workflow.id) ?? { runs24h: 0, failed24h: 0, deadSteps: 0, lastRunAt: null, lastRunStatus: null },
      });
    }
    return out;
  }

  async detail(p: Principal, id: string) {
    this.require(p);
    const workflow = await this.repo.workflow(this.pool, id);
    if (!workflow) throw notFound('Workflow not found');
    const versions = await this.repo.versions(this.pool, id);
    const current = workflow.currentVersionId ? versions.find((v) => v.id === workflow.currentVersionId) ?? null : null;
    const draft = versions.find((v) => v.status === 'draft') ?? null;
    const tokens = await this.repo.tokens(this.pool, id);
    const stats = await this.repo.workflowStats(this.pool, [id]);
    return {
      ...shape(workflow),
      versions: versions.map((v) => ({ id: v.id, versionNo: v.versionNo, status: v.status, createdAt: v.createdAt, publishedAt: v.publishedAt, publishedBy: v.publishedBy })),
      current: current ? { id: current.id, versionNo: current.versionNo, definition: current.definition } : null,
      draft: draft ? { id: draft.id, versionNo: draft.versionNo, definition: draft.definition } : null,
      tokens: tokens.map((t) => ({ id: t.id, label: t.label, createdAt: t.createdAt, lastUsedAt: t.lastUsedAt, revokedAt: t.revokedAt })),
      health: await this.health(workflow, current),
      stats: stats.get(id) ?? { runs24h: 0, failed24h: 0, deadSteps: 0, lastRunAt: null, lastRunStatus: null },
    };
  }

  async create(p: Principal, input: z.infer<typeof workflowInput>): Promise<{ id: string }> {
    this.require(p);
    await this.requireAccounts(input.ownerUserId, input.actingUserId);
    const workflow = await this.repo.insertWorkflow(this.pool, {
      nameEn: input.nameEn,
      nameAr: input.nameAr,
      siteId: input.siteId ?? null,
      ownerUserId: input.ownerUserId,
      actingUserId: input.actingUserId,
      createdBy: p.id,
    });
    await this.audit.append(this.pool, { actorId: p.id, entity: 'automation_workflow', entityId: workflow.id, action: 'create', before: null, after: { nameEn: input.nameEn } });
    return { id: workflow.id };
  }

  async update(p: Principal, id: string, input: Partial<z.infer<typeof workflowInput>>): Promise<void> {
    this.require(p);
    const workflow = await this.repo.workflow(this.pool, id);
    if (!workflow) throw notFound('Workflow not found');
    if (input.ownerUserId || input.actingUserId) await this.requireAccounts(input.ownerUserId ?? workflow.ownerUserId, input.actingUserId ?? workflow.actingUserId);
    await this.repo.updateWorkflow(this.pool, id, {
      ...(input.nameEn !== undefined ? { nameEn: input.nameEn } : {}),
      ...(input.nameAr !== undefined ? { nameAr: input.nameAr } : {}),
      ...(input.siteId !== undefined ? { siteId: input.siteId } : {}),
      ...(input.ownerUserId !== undefined ? { ownerUserId: input.ownerUserId } : {}),
      ...(input.actingUserId !== undefined ? { actingUserId: input.actingUserId } : {}),
    });
    await this.audit.append(this.pool, { actorId: p.id, entity: 'automation_workflow', entityId: id, action: 'update', before: { nameEn: workflow.nameEn }, after: input });
  }

  /**
   * Saves the canvas. Editing a workflow that is live writes a new draft version and leaves the
   * published one untouched, so a run in flight finishes on the version it started on.
   */
  async saveDefinition(p: Principal, id: string, raw: unknown): Promise<{ versionId: string; versionNo: number; issues: DefinitionIssue[] }> {
    this.require(p);
    const workflow = await this.repo.workflow(this.pool, id);
    if (!workflow) throw notFound('Workflow not found');
    if (workflow.archivedAt) throw conflict('This workflow is archived');
    const parsed = parseDefinition(raw);
    // A board the server has just called invalid is not stored. Saving it as a draft meant the person was
    // told "2 refusals" and the workflow's draft definition then held a board with no connector, which
    // the screen reads back as if it were saved work: publish was refused, but the damage looked like a
    // saved board. The last valid definition stays, and the refusal names the same cards publish names.
    // Only structure is judged here - an account or a stage that does not exist yet is publish's
    // question, so a board can still be saved while the installation is being set up.
    if (parsed.issues.length > 0) {
      throw invalid(
        'This workflow cannot be saved yet',
        Object.fromEntries(parsed.issues.map((issue, index) => [`definition.${index}`, `${issue.code}${issue.nodeId ? `@${issue.nodeId}` : ''}`])),
      );
    }
    const issues = [...parsed.issues];
    const latest = await this.repo.latestVersion(this.pool, id);
    let versionId: string;
    let versionNo: number;
    if (latest && latest.status === 'draft') {
      versionId = latest.id;
      versionNo = latest.versionNo;
      await this.repo.updateDraftVersion(this.pool, latest.id, (parsed.definition ?? latest.definition) as AutomationDefinition);
    } else {
      const created = await this.repo.insertVersion(this.pool, {
        workflowId: id,
        definition: (parsed.definition ?? { version: 1, nodes: [], edges: [] }) as AutomationDefinition,
        createdBy: p.id,
      });
      versionId = created.id;
      versionNo = created.versionNo;
    }
    await this.audit.append(this.pool, { actorId: p.id, entity: 'automation_workflow', entityId: id, action: 'save_definition', before: null, after: { versionNo, issues: issues.length } });
    return { versionId, versionNo, issues };
  }

  /** Publishes a version, after checking it against the installation's own types, fields, stages and accounts. */
  async publish(p: Principal, id: string, versionId?: string): Promise<{ versionId: string; versionNo: number }> {
    this.require(p);
    const workflow = await this.repo.workflow(this.pool, id);
    if (!workflow) throw notFound('Workflow not found');
    if (workflow.archivedAt) throw conflict('This workflow is archived');
    const version = versionId ? await this.repo.version(this.pool, versionId) : await this.repo.latestVersion(this.pool, id);
    if (!version || version.workflowId !== id) throw notFound('Version not found');
    if (version.status === 'published') return { versionId: version.id, versionNo: version.versionNo };
    // The canvas refuses a board that is not runnable yet and names each refusal on a card. Publish
    // asks the same question of the stored definition and refuses with the same names: a save that
    // reported refusals must not be publishable, or the toast says "published" over a workflow that
    // can only do nothing. Structure first - a trigger, one way out of every card, every card
    // reachable - and then the installation's own types, fields, stages and accounts.
    const structural = parseDefinition(version.definition);
    const issues: DefinitionIssue[] = [...structural.issues];
    if (structural.definition) issues.push(...(await this.validate(structural.definition, workflow)));
    if (issues.length > 0) {
      throw invalid(
        'This workflow cannot be published yet',
        Object.fromEntries(issues.map((issue, index) => [`definition.${index}`, `${issue.code}${issue.nodeId ? `@${issue.nodeId}` : ''}`])),
      );
    }
    await this.repo.publishVersion(this.pool, { workflowId: id, versionId: version.id, publishedBy: p.id });
    const trigger = triggerOf(version.definition);
    if (trigger) await this.repo.replaceTriggerIndex(this.pool, { workflowId: id, versionId: version.id, types: [trigger.config.type] });
    await this.audit.append(this.pool, { actorId: p.id, entity: 'automation_workflow', entityId: id, action: 'publish', before: null, after: { versionNo: version.versionNo } });
    return { versionId: version.id, versionNo: version.versionNo };
  }

  async pause(p: Principal, id: string): Promise<void> {
    this.require(p);
    const workflow = await this.repo.workflow(this.pool, id);
    if (!workflow) throw notFound('Workflow not found');
    if (workflow.status !== 'live') throw conflict('Only a live workflow can be paused');
    await this.repo.setWorkflowStatus(this.pool, id, 'paused');
    await this.audit.append(this.pool, { actorId: p.id, entity: 'automation_workflow', entityId: id, action: 'pause', before: { status: 'live' }, after: { status: 'paused' } });
  }

  async resume(p: Principal, id: string): Promise<void> {
    this.require(p);
    const workflow = await this.repo.workflow(this.pool, id);
    if (!workflow) throw notFound('Workflow not found');
    if (workflow.status !== 'paused') throw conflict('Only a paused workflow can be resumed');
    if (!workflow.currentVersionId) throw conflict('This workflow has never been published');
    await this.repo.setWorkflowStatus(this.pool, id, 'live');
    await this.audit.append(this.pool, { actorId: p.id, entity: 'automation_workflow', entityId: id, action: 'resume', before: { status: 'paused' }, after: { status: 'live' } });
  }

  async archive(p: Principal, id: string): Promise<void> {
    this.require(p);
    const workflow = await this.repo.workflow(this.pool, id);
    if (!workflow) throw notFound('Workflow not found');
    await this.repo.archiveWorkflow(this.pool, id);
    await this.repo.clearTriggerIndex(this.pool, id);
    await this.audit.append(this.pool, { actorId: p.id, entity: 'automation_workflow', entityId: id, action: 'archive', before: { status: workflow.status }, after: { status: 'archived' } });
  }

  async issueToken(p: Principal, id: string, label: string): Promise<{ token: string }> {
    this.require(p);
    const workflow = await this.repo.workflow(this.pool, id);
    if (!workflow) throw notFound('Workflow not found');
    const token = `flowauto_${randomBytes(24).toString('base64url')}`;
    await this.repo.insertToken(this.pool, { workflowId: id, label, tokenHash: createHash('sha256').update(token).digest('hex') });
    await this.audit.append(this.pool, { actorId: p.id, entity: 'automation_workflow', entityId: id, action: 'issue_token', before: null, after: { label } });
    return { token };
  }

  async revokeToken(p: Principal, id: string, tokenId: string): Promise<void> {
    this.require(p);
    const done = await this.repo.revokeToken(this.pool, id, tokenId);
    if (!done) throw notFound('Token not found');
  }

  async runs(p: Principal, filter: { workflowId?: string; status?: string; documentId?: string; limit?: number }): Promise<RunRow[]> {
    this.require(p);
    return this.repo.runs(this.pool, {
      ...(filter.workflowId ? { workflowId: filter.workflowId } : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.documentId ? { documentId: filter.documentId } : {}),
      limit: Math.min(filter.limit ?? 50, 200),
    });
  }

  /**
   * One run, seen from the paper it touched. The full run page is behind admin.automations, which is
   * the right to configure a workflow and to cancel and replay a run - not a read right. Handing it to
   * a paper's creator would let them stop other people's automations. This view is scoped to a paper
   * the reader can already open and may read through automation.read, and it carries the run's status,
   * its reason, its steps and the paper. It never carries the definition, the other papers a workflow
   * touched, or the acting account's grants.
   */
  async runForPaper(p: Principal, runId: string) {
    const detail = await this.engine.runDetail(runId);
    const paper = detail.document;
    if (!paper) throw notFound('This run is not attached to a paper');
    const doc = await this.docs.get(this.pool, paper.id);
    if (!doc || !(await canOpenDocument(this.pool, this.docs, p, doc))) throw notFound('Document not found');
    const scope = {
      siteId: doc.siteId,
      departmentId: doc.departmentId ?? null,
      documentTypeId: doc.docTypeId,
      paperId: doc.id,
      paper: {
        id: doc.id,
        siteId: doc.siteId,
        departmentId: doc.departmentId ?? null,
        documentTypeId: doc.docTypeId,
        status: doc.status,
        creatorId: doc.creatorId,
        amount: doc.amount === null || doc.amount === undefined ? null : Number(doc.amount),
        stepNo: doc.currentStep ?? null,
      },
    };
    if (!mayReadThroughAutomation(p, scope)) throw forbidden('You may not read this paper through automation');
    const run = detail.run;
    return {
      id: run.id,
      status: run.status,
      reasonCode: run.reasonCode,
      error: run.error,
      createdAt: run.createdAt,
      startedAt: run.startedAt,
      finishedAt: run.finishedAt,
      paper: { id: doc.id, number: run.documentNumber ?? doc.number ?? null },
      steps: detail.steps.map((step) => ({
        nodeId: step.nodeId,
        nodeKind: step.nodeKind,
        status: step.status,
        attempt: step.attempt,
        error: step.error ?? null,
      })),
    };
  }

  async runDetail(p: Principal, runId: string) {
    this.require(p);
    return this.engine.runDetail(runId);
  }

  async deliveries(p: Principal, workflowId: string, limit = 50) {
    this.require(p);
    return this.repo.deliveriesOfWorkflow(this.pool, workflowId, Math.min(limit, 200));
  }

  // ---------------------------------------------------------------- the public webhook

  /**
   * One inbound call. The token is the credential, the payload's idempotency key stops the same event
   * being acted on twice, the body is capped, and one token cannot hammer the installation.
   */
  async receiveWebhook(token: string, payload: unknown, headers: Record<string, string>, bodyBytes: number): Promise<{ status: 'accepted' | 'duplicate'; eventId: string | null }> {
    if (bodyBytes > this.webhookMaxBytes) throw invalid('The payload is larger than this installation accepts', { payload: 'payload_too_large' });
    const hash = createHash('sha256').update(token).digest('hex');
    const found = await this.repo.tokenWorkflow(this.pool, hash);
    if (!found) throw notFound('Unknown webhook token');
    if (!found.enabled) throw conflict('This workflow is not live', { workflow: 'workflow_archived' });
    if (!(await this.throttle.allow(hash))) throw tooBusy('Too many calls on this token; try again in a minute');
    const body = (payload ?? {}) as Record<string, unknown>;
    if (typeof body !== 'object' || Array.isArray(body)) throw invalid('The payload must be a JSON object', { payload: 'payload_invalid' });
    const key = String(body.idempotencyKey ?? headers['idempotency-key'] ?? '').slice(0, 200) || null;
    const eventId = await this.repo.insertEvent(this.pool, {
      type: 'webhook',
      documentId: null,
      siteId: null,
      actorId: null,
      payload: { paper: null, trigger: { kind: 'webhook', key, workflowId: found.workflowId }, event: body },
      dedupeKey: key ? `webhook:${found.workflowId}:${key}` : `webhook:${found.workflowId}:${randomBytes(12).toString('hex')}`,
    });
    await this.repo.touchToken(this.pool, found.tokenId);
    return { status: eventId ? 'accepted' : 'duplicate', eventId };
  }

  // ---------------------------------------------------------------- checking a definition

  /** Everything a definition names has to exist in this installation. */
  private async validate(definition: AutomationDefinition, workflow: WorkflowRow): Promise<DefinitionIssue[]> {
    const issues: DefinitionIssue[] = [];
    const types = await this.repo.allTypeCodes(this.pool);
    const typeByCode = new Map(types.map((t) => [t.code, t]));
    const namedTypes = new Set<string>();
    for (const node of definition.nodes) {
      const config = node.config as Record<string, unknown>;
      if (node.kind === 'trigger') {
        for (const code of (config.typeCodes as string[] | undefined) ?? []) {
          namedTypes.add(code);
          if (!typeByCode.has(code)) issues.push({ code: 'type_unknown', nodeId: node.id, detail: code });
        }
      }
      if (node.kind === 'action' && config.action === 'create_paper' && typeof config.typeCode === 'string') {
        namedTypes.add(config.typeCode);
        if (!typeByCode.has(config.typeCode)) issues.push({ code: 'type_unknown', nodeId: node.id, detail: config.typeCode });
      }
    }

    // Every template path has to be one the engine can read.
    for (const node of definition.nodes) {
      for (const path of pathsOf(node.config)) {
        if (!isKnownFieldRef(path)) issues.push({ code: 'template_path_unknown', nodeId: node.id, detail: path });
      }
    }

    // Every form field a definition names has to belong to a type it can act on.
    const relevant = namedTypes.size > 0 ? types.filter((t) => namedTypes.has(t.code)) : types;
    const knownFields = new Set<string>();
    for (const type of relevant) {
      const schema = (type.formSchema ?? { fields: [] }) as { fields: { key: string }[] };
      for (const field of schema.fields ?? []) knownFields.add(field.key);
    }
    for (const key of referencedFieldKeys(definition)) {
      if (knownFields.has(key)) continue;
      const owner = definition.nodes.find((node) => JSON.stringify(node.config).includes(key));
      issues.push({ code: 'field_unknown', ...(owner ? { nodeId: owner.id } : {}), detail: key });
    }

    const statuses = new Set(await this.repo.statusCodes(this.pool));
    const roles = new Set(await this.repo.roleCodes(this.pool));
    for (const node of definition.nodes) {
      const config = node.config as Record<string, unknown>;
      if (node.kind === 'trigger') {
        for (const status of (config.statuses as string[] | undefined) ?? []) {
          if (!statuses.has(status)) issues.push({ code: 'status_unknown', nodeId: node.id, detail: status });
        }
        if (config.type === 'schedule' && !config.schedule) issues.push({ code: 'trigger_unknown', nodeId: node.id, detail: 'schedule' });
        if (config.type === 'field_changed' && !config.field) issues.push({ code: 'trigger_unknown', nodeId: node.id, detail: 'field' });
      }
      if (node.kind !== 'action') continue;
      if (config.action === 'assign_stage' && config.toRole && !roles.has(String(config.toRole))) {
        issues.push({ code: 'role_unknown', nodeId: node.id, detail: String(config.toRole) });
      }
      if (config.action === 'notify' && config.role && !roles.has(String(config.role))) {
        issues.push({ code: 'role_unknown', nodeId: node.id, detail: String(config.role) });
      }
      for (const key of ['toUserId', 'userId', 'creatorId'] as const) {
        const id = config[key];
        if (typeof id === 'string' && !(await this.repo.accountExists(this.pool, id))) issues.push({ code: 'account_unknown', nodeId: node.id, detail: id });
      }
      if (config.action === 'notify') {
        // An audience with nobody in it produces no recipients, and the step dies with a refusal the
        // person could have been told about before they published.
        if (config.audience === 'user' && !config.userId) issues.push({ code: 'notification_refused', nodeId: node.id, detail: 'audience_user' });
        if (config.audience === 'role' && !config.role) issues.push({ code: 'notification_refused', nodeId: node.id, detail: 'audience_role' });
      }
      if (config.action === 'decide' && config.target === 'created_paper') {
        // The one decision that can be settled from the definition alone: a paper the acting account
        // raised itself can never be decided by that account, because a creator may not decide their
        // own paper. Every other decide depends on the paper and stays a run-time question.
        const creator = definition.nodes.find((n) => n.kind === 'action' && (n.config as Record<string, unknown>).action === 'create_paper');
        const c = (creator?.config ?? {}) as Record<string, unknown>;
        const createdByActingAccount = c.creatorFrom === 'acting_account' || (c.creatorFrom === 'fixed' && c.creatorId === workflow.actingUserId);
        if (createdByActingAccount) issues.push({ code: 'acting_account_not_allowed', nodeId: node.id, detail: 'creator_is_acting_account' });
      }
      if (config.action === 'start_workflow') {
        const target = typeof config.workflowId === 'string' ? await this.repo.workflow(this.pool, config.workflowId) : null;
        if (!target || target.archivedAt) issues.push({ code: 'workflow_unknown', nodeId: node.id, detail: String(config.workflowId ?? '') });
        // A target with no published version cannot be started. A version is never un-published, so
        // this stays true for as long as the target is not archived.
        else if (!target.currentVersionId) issues.push({ code: 'version_not_published', nodeId: node.id, detail: String(config.workflowId) });
      }
      if (config.action === 'webhook') {
        const timeout = config.timeoutMs;
        /* v8 ignore start -- kept, not removed, and here is why it cannot be reached from a request.
         * The definition schema caps timeoutMs at AUTOMATION_LIMITS.maxTimeoutMs, the engine parses
         * the same schema before it runs a stored step, and no configuration import writes an
         * automation definition. So no API call can put a value here that trips it. It stays because
         * a row stored when the cap was different would otherwise reach the engine unchecked, and a
         * refusal at publish with a name is better than a failure at three in the morning. */
        if (typeof timeout === 'number' && (timeout < AUTOMATION_LIMITS.minTimeoutMs || timeout > AUTOMATION_LIMITS.maxTimeoutMs)) {
          issues.push({ code: 'timeout_out_of_range', nodeId: node.id, detail: String(timeout) });
        }
        /* v8 ignore stop */
      }
    }

    // The account the engine acts as has to be able to do what the workflow asks. A pending password
    // change is a transient state of a person, not a property of the definition, so it is reported on
    // the card and does not block publishing a workflow that is otherwise correct.
    issues.push(
      ...(await this.health(workflow, null)).issues
        .filter((issue) => issue.detail !== 'password_change_required')
        .map((issue) => ({ code: issue.code, detail: issue.detail })),
    );
    return issues;
  }

  /**
   * Can the account this workflow acts as still do what the workflow does? A disabled account, a
   * factory it no longer reaches, or a type it no longer holds is shown on the workflow's card, so it
   * is caught before a run fails at two in the morning.
   */
  async health(workflow: WorkflowRow, version: VersionRow | null): Promise<WorkflowHealth> {
    const issues: { code: AutomationReason; detail: string }[] = [];
    const principal = await this.users.loadPrincipal(this.pool, workflow.actingUserId);
    if (!principal) return { ok: false, issues: [{ code: 'acting_account_unavailable', detail: workflow.actingUserId }] };
    if (principal.mustChangePassword) issues.push({ code: 'acting_account_unavailable', detail: 'password_change_required' });
    if (workflow.siteId && !principal.siteIds.includes(workflow.siteId) && !can(principal, 'visibility.otherFactories')) {
      issues.push({ code: 'acting_account_not_allowed', detail: workflow.siteId });
    }
    const published = version ?? (workflow.currentVersionId ? await this.repo.version(this.pool, workflow.currentVersionId) : null);
    if (published) {
      const granted = new Set(await this.repo.grantedTypeCodes(this.pool, workflow.actingUserId));
      for (const node of published.definition.nodes) {
        const config = node.config as Record<string, unknown>;
        if (node.kind !== 'action' || config.action !== 'create_paper') continue;
        const code = String(config.typeCode ?? '');
        // Asked about the type, not about the company: a grant on one type has to answer for that type,
        // and a question with no type in it can only ever be answered by a rule that names none.
        const typeId = code ? await this.repo.typeIdByCode(this.pool, code) : null;
        const mayCreate = typeId ? canOnDocumentType(principal, 'documents.createOnBehalf', typeId) : false;
        if (code && !granted.has(code) && !mayCreate) {
          issues.push({ code: 'acting_account_not_allowed', detail: code });
        }
      }
    }
    return { ok: issues.length === 0, issues };
  }

  private async requireAccounts(ownerUserId: string, actingUserId: string): Promise<void> {
    if (!(await this.repo.accountExists(this.pool, ownerUserId))) throw invalid('The account that owns this workflow does not exist', { ownerUserId: 'account_unknown' });
    if (!(await this.repo.accountExists(this.pool, actingUserId))) throw invalid('The account this workflow acts as does not exist', { actingUserId: 'account_unknown' });
  }
}

function shape(workflow: WorkflowRow) {
  return {
    id: workflow.id,
    nameEn: workflow.nameEn,
    nameAr: workflow.nameAr,
    siteId: workflow.siteId,
    ownerUserId: workflow.ownerUserId,
    actingUserId: workflow.actingUserId,
    status: workflow.status,
    currentVersionId: workflow.currentVersionId,
    createdAt: workflow.createdAt,
    updatedAt: workflow.updatedAt,
  };
}

function triggerSummary(version: VersionRow): { type: string; labelEn: string; labelAr: string } | null {
  const trigger = triggerOf(version.definition);
  if (!trigger) return null;
  return { type: trigger.config.type, labelEn: trigger.node.labelEn, labelAr: trigger.node.labelAr };
}

/** Every {{path}} in a node's configuration, including the values mapped onto a new paper. */
function pathsOf(config: Record<string, unknown>): string[] {
  const out: string[] = [];
  const visit = (value: unknown): void => {
    if (typeof value === 'string') {
      out.push(...templatePaths(value));
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (value && typeof value === 'object') {
      for (const item of Object.values(value)) visit(item);
    }
  };
  visit(config);
  return out;
}
