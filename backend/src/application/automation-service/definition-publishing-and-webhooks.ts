import { createHash, randomBytes } from 'node:crypto';
import { conflict, invalid, notFound, tooBusy } from '../../shared/errors.js';
import { canOnDocumentType } from '../../domain/capabilities.js';
import { hasSiteAccess, type Principal } from '../../domain/authorization.js';
import { type AutomationReason } from '../../domain/automation-policy.js';
import { parseDefinition, triggerOf, type AutomationDefinition, type DefinitionIssue } from '../../domain/automation-definition.js';
import type { VersionRow, WorkflowRow } from '../../infrastructure/repositories/automation-repository.js';
import { AutomationService } from './automation-service.js';
import { shape, triggerSummary } from './creation-and-inputs.js';
import { paperFromWebhookBody } from './webhook-paper.js';
import { VersionStatus } from '../../domain/automation-status.js';
import { redactDefinitionSecrets, sealWebhookSecrets } from './webhook-secrets.js';

export const __AutomationService_saveDefinition: AutomationService['saveDefinition'] = async function(this: AutomationService, p: Principal, id: string, raw: unknown) {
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
    // The webhook secret inside the definition jsonb is write-only: sealed
    // before it is stored, never returned by detail, and carried over when
    // a re-save sends it back empty (the editor never saw the value).
    const definition = sealWebhookSecrets(this, parsed.definition as AutomationDefinition, latest?.definition ?? null);
    let versionId: string;
    let versionNo: number;
    if (latest && latest.status === VersionStatus.Draft) {
      versionId = latest.id;
      versionNo = latest.versionNo;
      await this.repo.updateDraftVersion(this.pool, latest.id, definition);
    } else {
      const created = await this.repo.insertVersion(this.pool, {
        workflowId: id,
        definition,
        createdBy: p.id,
      });
      versionId = created.id;
      versionNo = created.versionNo;
    }
    await registerWebhookDestinations(this, p, definition);
    await this.audit.append(this.pool, { actorId: p.id, entity: 'automation_workflow', entityId: id, action: 'save_definition', before: null, after: { versionNo, issues: issues.length } });
    return { versionId, versionNo, issues };
  };

export const __AutomationService_publish: AutomationService['publish'] = async function(this: AutomationService, p: Principal, id: string, versionId?: string) {
    this.require(p);
    const workflow = await this.repo.workflow(this.pool, id);
    if (!workflow) throw notFound('Workflow not found');
    if (workflow.archivedAt) throw conflict('This workflow is archived');
    const version = versionId ? await this.repo.version(this.pool, versionId) : await this.repo.latestVersion(this.pool, id);
    if (!version || version.workflowId !== id) throw notFound('Version not found');
    if (version.status === VersionStatus.Published) return { versionId: version.id, versionNo: version.versionNo };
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
    await registerWebhookDestinations(this, p, version.definition);
    await this.repo.publishVersion(this.pool, { workflowId: id, versionId: version.id, publishedBy: p.id });
    const trigger = triggerOf(version.definition);
    if (trigger) await this.repo.replaceTriggerIndex(this.pool, { workflowId: id, versionId: version.id, types: [trigger.config.type] });
    await this.audit.append(this.pool, { actorId: p.id, entity: 'automation_workflow', entityId: id, action: 'publish', before: null, after: { versionNo: version.versionNo } });
    return { versionId: version.id, versionNo: version.versionNo };
  };

export const __AutomationService_health: AutomationService['health'] = async function(this: AutomationService, workflow: WorkflowRow, version: VersionRow | null) {
    const issues: { code: AutomationReason; detail: string }[] = [];
    const principal = await this.users.loadPrincipal(this.pool, workflow.actingUserId);
    if (!principal) return { ok: false, issues: [{ code: 'acting_account_unavailable', detail: workflow.actingUserId }] };
    if (principal.mustChangePassword) issues.push({ code: 'acting_account_unavailable', detail: 'password_change_required' });
    if (workflow.siteId && !hasSiteAccess(principal, workflow.siteId)) {
      issues.push({ code: 'acting_account_not_allowed', detail: workflow.siteId });
    }
    const published = version ?? (workflow.currentVersionId ? await this.repo.version(this.pool, workflow.currentVersionId) : null);
    if (published) {
      const granted = new Set(await this.repo.grantedTypeCodes(this.pool, workflow.actingUserId));
      for (const node of published.definition.nodes) {
        const config = node.config as {[key: string]: unknown};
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
  };

export const __AutomationService_receiveWebhook: AutomationService['receiveWebhook'] = async function(this: AutomationService, token: string, payload: unknown, headers: {[key: string]: string}, bodyBytes: number) {
    if (bodyBytes > this.webhookMaxBytes) throw invalid('The payload is larger than this installation accepts', { payload: 'payload_too_large' });
    const hash = createHash('sha256').update(token).digest('hex');
    const found = await this.repo.tokenWorkflow(this.pool, hash);
    if (!found) throw notFound('Unknown webhook token');
    if (!found.enabled) throw conflict('This workflow is not live', { workflow: 'workflow_archived' });
    if (!(await this.throttle.allow(hash))) throw tooBusy('Too many calls on this token; try again in a minute');
    const body = (payload ?? {}) as {[key: string]: unknown};
    if (typeof body !== 'object' || Array.isArray(body)) throw invalid('The payload must be a JSON object', { payload: 'payload_invalid' });
    const key = String(body.idempotencyKey ?? headers['idempotency-key'] ?? '').slice(0, 200) || null;
    // His decision: a webhook payload may name the paper this run is about, by id or by number, and that
    // becomes the run's paper. Without one the run has no paper, and a wait that needs it says so at once
    // instead of parking.
    const paper = await paperFromWebhookBody(this.pool, body);
    const eventId = await this.repo.insertEvent(this.pool, {
      type: 'webhook',
      documentId: paper,
      siteId: null,
      actorId: null,
      payload: { paper: null, trigger: { kind: 'webhook', key, workflowId: found.workflowId }, event: body },
      dedupeKey: key ? `webhook:${found.workflowId}:${key}` : `webhook:${found.workflowId}:${randomBytes(12).toString('hex')}`,
    });
    await this.repo.touchToken(this.pool, found.tokenId);
    return { status: eventId ? 'accepted' : 'duplicate', eventId };
  };

export const __AutomationService_detail: AutomationService['detail'] = async function(this: AutomationService, p: Principal, id: string) {
    this.require(p);
    const workflow = await this.repo.workflow(this.pool, id);
    if (!workflow) throw notFound('Workflow not found');
    const versions = await this.repo.versions(this.pool, id);
    const current = workflow.currentVersionId ? versions.find((v) => v.id === workflow.currentVersionId) ?? null : null;
    const draft = versions.find((v) => v.status === VersionStatus.Draft) ?? null;
    const tokens = await this.repo.tokens(this.pool, id);
    const stats = await this.repo.workflowStats(this.pool, [id]);
    return {
      ...shape(workflow),
      versions: versions.map((v) => ({ id: v.id, versionNo: v.versionNo, status: v.status, createdAt: v.createdAt, publishedAt: v.publishedAt, publishedBy: v.publishedBy })),
      current: current ? { id: current.id, versionNo: current.versionNo, definition: redactDefinitionSecrets(current.definition) } : null,
      draft: draft ? { id: draft.id, versionNo: draft.versionNo, definition: redactDefinitionSecrets(draft.definition) } : null,
      tokens: tokens.map((t) => ({ id: t.id, label: t.label, createdAt: t.createdAt, lastUsedAt: t.lastUsedAt, revokedAt: t.revokedAt })),
      health: await this.health(workflow, current),
      stats: stats.get(id) ?? { runs24h: 0, failed24h: 0, deadSteps: 0, lastRunAt: null, lastRunStatus: null },
    };
  };

export const __AutomationService_list: AutomationService['list'] = async function(this: AutomationService, p: Principal) {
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
  };

/**
 * Every webhook address a definition names is registered as a pending
 * destination when the board is saved/published, so the approver sees it
 * before any run can call it. A templated or unparseable address is left to
 * the call-time gate, which registers the rendered URL pending and refuses.
 */
async function registerWebhookDestinations(
  service: AutomationService,
  p: Principal,
  definition: AutomationDefinition,
): Promise<void> {
  for (const node of definition.nodes) {
    const config = node.config as { action?: string; url?: string };
    if (node.kind !== 'action' || config.action !== 'webhook' || !config.url) continue;
    try {
      await service.destinations.ensurePending(config.url, 'automation_webhook', p.id);
    } catch {
      // Not a registrable address (metadata/malformed): the call-time gate refuses it.
    }
  }
}
