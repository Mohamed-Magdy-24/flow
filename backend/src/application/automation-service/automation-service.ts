import { __AutomationService_validate as __delegate_AutomationService_validate, __AutomationService_runForPaper as __delegate_AutomationService_runForPaper } from './validation-and-paper-runs.js';
import { paperFromWebhookBody } from './webhook-paper.js';
import { __AutomationService_saveDefinition as __delegate_AutomationService_saveDefinition, __AutomationService_publish as __delegate_AutomationService_publish, __AutomationService_health as __delegate_AutomationService_health, __AutomationService_receiveWebhook as __delegate_AutomationService_receiveWebhook, __AutomationService_detail as __delegate_AutomationService_detail, __AutomationService_list as __delegate_AutomationService_list } from './definition-publishing-and-webhooks.js';
import { __AutomationService_create as __delegate_AutomationService_create } from './creation-and-inputs.js';
import { createHash, randomBytes } from 'node:crypto';
import type pg from 'pg';
import { z } from 'zod';
import { conflict, forbidden, invalid, notFound } from '../../shared/errors.js';
import { can } from '../../domain/capabilities.js';
import type { Principal } from '../../domain/authorization.js';
import { type AutomationDefinition, type DefinitionIssue } from '../../domain/automation-definition.js';
import type { RunRow, VersionRow, WorkflowRow } from '../../infrastructure/repositories/automation-repository.js';
import type { AutomationConfigStore } from '../automation-ports.js';
import type { DocumentRepository } from '../../infrastructure/repositories/document-repository.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { UserRepository } from '../../infrastructure/repositories/user-repository.js';
import type { IntegrationSecret } from '../../infrastructure/security/integration-secret.js';
import type { RateLimiter } from '../ports.js';
import type { AutomationEngine } from '../automation-engine.js';
import { workflowInput } from './creation-and-inputs.js';
import type { DestinationGate } from '../outbound-destination-service.js';
import type { WorkflowHealth } from './creation-and-inputs.js';
import type { WebhookReceiptStatus } from '../../domain/webhook-receipt.js';
import { WorkflowStatus } from '../../domain/automation-status.js';

/** The audit name for an archived workflow; the row itself is paused with archived_at set. */
const ARCHIVED_WORKFLOW_AUDIT_STATUS = 'archived' as const;

export class AutomationService {
constructor(
     readonly pool: pg.Pool,
     readonly repo: AutomationConfigStore,
     readonly audit: AuditRepository,
     readonly users: UserRepository,
     readonly secrets: IntegrationSecret,
     readonly engine: AutomationEngine,
     readonly docs: DocumentRepository,
     readonly throttle: RateLimiter,
     readonly webhookMaxBytes: number,
     readonly destinations: DestinationGate,
  ) {}
 require(p: Principal): void {
    if (!can(p, 'admin.automations')) throw forbidden('Only the CFO, GM or administrator can configure automations');
  }
async overview(p: Principal) {
    this.require(p);
    return this.repo.overview(this.pool);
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
async pause(p: Principal, id: string): Promise<void> {
    this.require(p);
    const workflow = await this.repo.workflow(this.pool, id);
    if (!workflow) throw notFound('Workflow not found');
    if (workflow.status !== WorkflowStatus.Live) throw conflict('Only a live workflow can be paused');
    await this.repo.setWorkflowStatus(this.pool, id, WorkflowStatus.Paused);
    await this.audit.append(this.pool, { actorId: p.id, entity: 'automation_workflow', entityId: id, action: 'pause', before: { status: WorkflowStatus.Live }, after: { status: WorkflowStatus.Paused } });
  }
async resume(p: Principal, id: string): Promise<void> {
    this.require(p);
    const workflow = await this.repo.workflow(this.pool, id);
    if (!workflow) throw notFound('Workflow not found');
    if (workflow.status !== WorkflowStatus.Paused) throw conflict('Only a paused workflow can be resumed');
    if (!workflow.currentVersionId) throw conflict('This workflow has never been published');
    await this.repo.setWorkflowStatus(this.pool, id, WorkflowStatus.Live);
    await this.audit.append(this.pool, { actorId: p.id, entity: 'automation_workflow', entityId: id, action: 'resume', before: { status: WorkflowStatus.Paused }, after: { status: WorkflowStatus.Live } });
  }
async archive(p: Principal, id: string): Promise<void> {
    this.require(p);
    const workflow = await this.repo.workflow(this.pool, id);
    if (!workflow) throw notFound('Workflow not found');
    await this.repo.archiveWorkflow(this.pool, id);
    await this.repo.clearTriggerIndex(this.pool, id);
    await this.audit.append(this.pool, { actorId: p.id, entity: 'automation_workflow', entityId: id, action: 'archive', before: { status: workflow.status }, after: { status: ARCHIVED_WORKFLOW_AUDIT_STATUS } });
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
async runDetail(p: Principal, runId: string) {
    this.require(p);
    return this.engine.runDetail(runId);
  }
async deliveries(p: Principal, workflowId: string, limit = 50) {
    this.require(p);
    return this.repo.deliveriesOfWorkflow(this.pool, workflowId, Math.min(limit, 200));
  }
 async requireAccounts(ownerUserId: string, actingUserId: string): Promise<void> {
    if (!(await this.repo.accountExists(this.pool, ownerUserId))) throw invalid('The account that owns this workflow does not exist', { ownerUserId: 'account_unknown' });
    if (!(await this.repo.accountExists(this.pool, actingUserId))) throw invalid('The account this workflow acts as does not exist', { actingUserId: 'account_unknown' });
  }

  validate(definition: AutomationDefinition, workflow: WorkflowRow): Promise<DefinitionIssue[]> { return __delegate_AutomationService_validate.call(this, definition, workflow); }
  runForPaper(p: Principal, runId: string): Promise<{ id: string; status: import("../../domain/automation-status.js").RunStatus; reasonCode: string | null; error: string | null; createdAt: Date; startedAt: Date | null; finishedAt: Date | null; paper: { id: string; number: string | null; }; steps: { nodeId: string; nodeKind: string; status: import("../../domain/automation-status.js").StepStatus; attempt: number; error: string | null; }[]; }> { return __delegate_AutomationService_runForPaper.call(this, p, runId); }
  saveDefinition(p: Principal, id: string, raw: unknown): Promise<{ versionId: string; versionNo: number; issues: DefinitionIssue[] }> { return __delegate_AutomationService_saveDefinition.call(this, p, id, raw); }
  publish(p: Principal, id: string, versionId?: string): Promise<{ versionId: string; versionNo: number }> { return __delegate_AutomationService_publish.call(this, p, id, versionId); }
  health(workflow: WorkflowRow, version: VersionRow | null): Promise<WorkflowHealth> { return __delegate_AutomationService_health.call(this, workflow, version); }
  receiveWebhook(token: string, payload: unknown, headers: {[key: string]: string}, bodyBytes: number): Promise<{ status: WebhookReceiptStatus; eventId: string | null }> { return __delegate_AutomationService_receiveWebhook.call(this, token, payload, headers, bodyBytes); }
  /** The paper a webhook payload names, by id or by number: his decision that a payload may carry one. */
  paperFromWebhook(body: {[key: string]: unknown}): Promise<string | null> { return paperFromWebhookBody(this.pool, body); }
  detail(p: Principal, id: string): Promise<{ versions: { id: string; versionNo: number; status: import("../../domain/automation-status.js").VersionStatus; createdAt: Date; publishedAt: Date | null; publishedBy: string | null; }[]; current: { id: string; versionNo: number; definition: AutomationDefinition; } | null; draft: { id: string; versionNo: number; definition: AutomationDefinition; } | null; tokens: { id: string; label: string; createdAt: Date; lastUsedAt: Date | null; revokedAt: Date | null; }[]; health: WorkflowHealth; stats: { runs24h: number; failed24h: number; deadSteps: number; lastRunAt: Date | null; lastRunStatus: string | null; }; id: string; nameEn: string; nameAr: string; siteId: string | null; ownerUserId: string; actingUserId: string; status: import("../../domain/automation-status.js").WorkflowStatus; currentVersionId: string | null; createdAt: Date; updatedAt: Date; }> { return __delegate_AutomationService_detail.call(this, p, id); }
  list(p: Principal): Promise<{ version: { id: string; versionNo: number; publishedAt: Date | null; } | null; trigger: { type: string; labelEn: string; labelAr: string; } | null; health: WorkflowHealth; stats: { runs24h: number; failed24h: number; deadSteps: number; lastRunAt: Date | null; lastRunStatus: string | null; }; id: string; nameEn: string; nameAr: string; siteId: string | null; ownerUserId: string; actingUserId: string; status: import("../../domain/automation-status.js").WorkflowStatus; currentVersionId: string | null; createdAt: Date; updatedAt: Date; }[]> { return __delegate_AutomationService_list.call(this, p); }
  create(p: Principal, input: z.infer<typeof workflowInput>): Promise<{ id: string }> { return __delegate_AutomationService_create.call(this, p, input); }
}

