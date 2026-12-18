import type { Db } from '../db/pool.js';
import type { AutomationDefinition } from '../../domain/automation-definition.js';
import type { AutomationReason } from '../../domain/automation-policy.js';
import { AutomationLookupRepository } from './automation-lookup-repository.js';
import { AutomationRunRepository } from './automation-run-repository.js';
import { AutomationWorkflowRepository } from './automation-workflow-repository.js';
import type {
  AttemptRow,
  EventRow,
  RunCursor,
  RunRow,
  RunStatus,
  StepRow,
  VersionRow,
  WorkflowRow,
  WorkflowStatus,
} from './automation-rows.js';

export type {
  AttemptRow,
  EventRow,
  EventState,
  RunCursor,
  RunRow,
  RunStatus,
  StepRow,
  StepStatus,
  VersionRow,
  VersionStatus,
  WorkflowRow,
  WorkflowStatus,
} from './automation-rows.js';

/**
 * Entry point only: workflows and versions live in AutomationWorkflowRepository, the event/run/
 * step queue in AutomationRunRepository, and the installation lookups in
 * AutomationLookupRepository. The public surface is unchanged; consumers that need only part of
 * it depend on the narrower stores in application/automation-ports.ts.
 */
export class AutomationRepository {
  private readonly workflowRepo = new AutomationWorkflowRepository();
  private readonly runRepo = new AutomationRunRepository();
  private readonly lookupRepo = new AutomationLookupRepository();

  async listWorkflows(db: Db, includeArchived = false): Promise<WorkflowRow[]> {
    return this.workflowRepo.listWorkflows(db, includeArchived);
  }

  async workflow(db: Db, id: string): Promise<WorkflowRow | null> {
    return this.workflowRepo.workflow(db, id);
  }

  async insertWorkflow(
    db: Db,
    p: { nameEn: string; nameAr: string; siteId: string | null; ownerUserId: string; actingUserId: string; createdBy: string },
  ): Promise<WorkflowRow> {
    return this.workflowRepo.insertWorkflow(db, p);
  }

  async updateWorkflow(
    db: Db,
    id: string,
    p: { nameEn?: string; nameAr?: string; siteId?: string | null; ownerUserId?: string; actingUserId?: string },
  ): Promise<void> {
    return this.workflowRepo.updateWorkflow(db, id, p);
  }

  async setWorkflowStatus(db: Db, id: string, status: WorkflowStatus): Promise<void> {
    return this.workflowRepo.setWorkflowStatus(db, id, status);
  }

  async setCurrentVersion(db: Db, id: string, versionId: string): Promise<void> {
    return this.workflowRepo.setCurrentVersion(db, id, versionId);
  }

  async archiveWorkflow(db: Db, id: string): Promise<void> {
    return this.workflowRepo.archiveWorkflow(db, id);
  }

  async versions(db: Db, workflowId: string): Promise<VersionRow[]> {
    return this.workflowRepo.versions(db, workflowId);
  }

  async version(db: Db, id: string): Promise<VersionRow | null> {
    return this.workflowRepo.version(db, id);
  }

  async hasSignatureOnRevision(db: Db, documentId: string, revision: number): Promise<boolean> {
    return this.lookupRepo.hasSignatureOnRevision(db, documentId, revision);
  }

  async latestVersion(db: Db, workflowId: string): Promise<VersionRow | null> {
    return this.workflowRepo.latestVersion(db, workflowId);
  }

  async insertVersion(db: Db, p: { workflowId: string; definition: AutomationDefinition; createdBy: string }): Promise<VersionRow> {
    return this.workflowRepo.insertVersion(db, p);
  }

  async updateDraftVersion(db: Db, id: string, definition: AutomationDefinition): Promise<void> {
    return this.workflowRepo.updateDraftVersion(db, id, definition);
  }

  async publishVersion(db: Db, p: { workflowId: string; versionId: string; publishedBy: string }): Promise<void> {
    return this.workflowRepo.publishVersion(db, p);
  }

  async replaceTriggerIndex(db: Db, p: { workflowId: string; versionId: string; types: readonly string[] }): Promise<void> {
    return this.workflowRepo.replaceTriggerIndex(db, p);
  }

  async clearTriggerIndex(db: Db, workflowId: string): Promise<void> {
    return this.workflowRepo.clearTriggerIndex(db, workflowId);
  }

  async subscribers(db: Db, type: string): Promise<{ workflowId: string; versionId: string }[]> {
    return this.workflowRepo.subscribers(db, type);
  }

  async hasSubscriber(db: Db, type: string): Promise<boolean> {
    return this.workflowRepo.hasSubscriber(db, type);
  }

  async insertEvent(
    db: Db,
    p: { type: string; documentId: string | null; siteId: string | null; actorId: string | null; payload: Record<string, unknown>; dedupeKey: string },
  ): Promise<string | null> {
    return this.runRepo.insertEvent(db, p);
  }

  async pendingEvents(db: Db, limit: number): Promise<EventRow[]> {
    return this.runRepo.pendingEvents(db, limit);
  }

  async event(db: Db, id: string): Promise<EventRow | null> {
    return this.runRepo.event(db, id);
  }

  async claimEvent(db: Db, id: string): Promise<boolean> {
    return this.runRepo.claimEvent(db, id);
  }

  async closeEvent(db: Db, id: string, state: 'done' | 'filtered' | 'failed', reasonCode: AutomationReason | null): Promise<void> {
    return this.runRepo.closeEvent(db, id, state, reasonCode);
  }

  async recentEvents(db: Db, limit: number): Promise<EventRow[]> {
    return this.runRepo.recentEvents(db, limit);
  }

  async insertRun(
    db: Db,
    p: { workflowId: string; versionId: string; eventId: string; documentId: string | null; depth: number; parentRunId: string | null },
  ): Promise<string | null> {
    return this.runRepo.insertRun(db, p);
  }

  async run(db: Db, id: string): Promise<RunRow | null> {
    return this.runRepo.run(db, id);
  }

  async runs(
    db: Db,
    filter: { workflowId?: string; status?: string; documentId?: string; limit: number },
  ): Promise<RunRow[]> {
    return this.runRepo.runs(db, filter);
  }

  async setRunDocument(db: Db, id: string, documentId: string): Promise<void> {
    return this.runRepo.setRunDocument(db, id, documentId);
  }

  async setRunCursor(db: Db, id: string, cursor: RunCursor): Promise<void> {
    return this.runRepo.setRunCursor(db, id, cursor);
  }

  async finishRun(db: Db, id: string, status: RunStatus, reasonCode: AutomationReason | null, error: string | null): Promise<void> {
    return this.runRepo.finishRun(db, id, status, reasonCode, error);
  }

  async setRunStatus(db: Db, id: string, status: RunStatus): Promise<void> {
    return this.runRepo.setRunStatus(db, id, status);
  }

  async requestCancel(db: Db, id: string, by: string): Promise<void> {
    return this.runRepo.requestCancel(db, id, by);
  }

  async insertStep(
    db: Db,
    p: { runId: string; nodeId: string; nodeKind: string; loopIndex: number; idempotencyKey: string; input: Record<string, unknown> },
  ): Promise<StepRow> {
    return this.runRepo.insertStep(db, p);
  }

  async step(db: Db, id: string): Promise<StepRow | null> {
    return this.runRepo.step(db, id);
  }

  async stepsOfRun(db: Db, runId: string): Promise<StepRow[]> {
    return this.runRepo.stepsOfRun(db, runId);
  }

  async readySteps(db: Db, limit: number): Promise<string[]> {
    return this.runRepo.readySteps(db, limit);
  }

  async claimStep(db: Db, id: string, leaseSeconds: number): Promise<StepRow | null> {
    return this.runRepo.claimStep(db, id, leaseSeconds);
  }

  async succeedStep(
    db: Db,
    p: { id: string; output: Record<string, unknown> | null; durationMs: number },
  ): Promise<void> {
    return this.runRepo.succeedStep(db, p);
  }

  async failStep(
    db: Db,
    p: { id: string; status: 'failed' | 'dead'; error: string; reasonCode: AutomationReason; nextAttemptAt: Date | null; durationMs: number },
  ): Promise<void> {
    return this.runRepo.failStep(db, p);
  }

  async waitStep(db: Db, p: { id: string; until: Date; durationMs: number; output: Record<string, unknown> | null }): Promise<void> {
    return this.runRepo.waitStep(db, p);
  }

  async skipStep(db: Db, p: { id: string; reasonCode: AutomationReason; detail: string }): Promise<void> {
    return this.runRepo.skipStep(db, p);
  }

  async cancelStep(db: Db, id: string): Promise<void> {
    return this.runRepo.cancelStep(db, id);
  }

  async reclaimStaleSteps(db: Db): Promise<string[]> {
    return this.runRepo.reclaimStaleSteps(db);
  }

  async claimDueWaits(db: Db, leaseSeconds: number): Promise<{ id: string; runId: string }[]> {
    return this.runRepo.claimDueWaits(db, leaseSeconds);
  }

  async replayStep(db: Db, p: { id: string; by: string }): Promise<boolean> {
    return this.runRepo.replayStep(db, p);
  }

  async recordAttempt(
    db: Db,
    p: {
      stepId: string;
      outcome: 'succeeded' | 'failed' | 'timeout' | 'refused';
      request: unknown;
      responseStatus: number | null;
      responseBody: string | null;
      error: string | null;
      reasonCode: AutomationReason | null;
      startedAt: Date;
      durationMs: number;
      droppedFields?: readonly string[];
    },
  ): Promise<void> {
    return this.runRepo.recordAttempt(db, p);
  }

  async attemptsOfStep(db: Db, stepId: string): Promise<AttemptRow[]> {
    return this.runRepo.attemptsOfStep(db, stepId);
  }

  async lockRun(db: Db, id: string): Promise<RunRow | null> {
    return this.runRepo.lockRun(db, id);
  }

  async reopenRun(db: Db, id: string): Promise<void> {
    return this.runRepo.reopenRun(db, id);
  }

  async cancelOpenSteps(db: Db, runId: string): Promise<number> {
    return this.runRepo.cancelOpenSteps(db, runId);
  }

  async insertToken(db: Db, p: { workflowId: string; label: string; tokenHash: string }): Promise<string> {
    return this.workflowRepo.insertToken(db, p);
  }

  async tokenWorkflow(db: Db, tokenHash: string): Promise<{ workflowId: string; tokenId: string; enabled: boolean } | null> {
    return this.workflowRepo.tokenWorkflow(db, tokenHash);
  }

  async touchToken(db: Db, tokenId: string): Promise<void> {
    return this.workflowRepo.touchToken(db, tokenId);
  }

  async tokens(db: Db, workflowId: string): Promise<{ id: string; label: string; createdAt: Date; lastUsedAt: Date | null; revokedAt: Date | null }[]> {
    return this.workflowRepo.tokens(db, workflowId);
  }

  async revokeToken(db: Db, workflowId: string, tokenId: string): Promise<boolean> {
    return this.workflowRepo.revokeToken(db, workflowId, tokenId);
  }

  async recordDelivery(
    db: Db,
    p: { eventId: string; workflowId: string; outcome: 'run' | 'filtered' | 'failed'; reasonCode: AutomationReason | null; runId: string | null },
  ): Promise<boolean> {
    return this.workflowRepo.recordDelivery(db, p);
  }

  async deliveriesOfWorkflow(
    db: Db,
    workflowId: string,
    limit: number,
  ): Promise<{ eventId: string; type: string; outcome: string; reasonCode: string | null; runId: string | null; at: Date }[]> {
    return this.workflowRepo.deliveriesOfWorkflow(db, workflowId, limit);
  }

  async documentTypeByCode(db: Db, code: string): Promise<{ id: string; code: string; workflowId: string; nameEn: string; nameAr: string; formSchema: unknown } | null> {
    return this.lookupRepo.documentTypeByCode(db, code);
  }

  async userName(db: Db, id: string): Promise<string | null> {
    return this.lookupRepo.userName(db, id);
  }

  async documentById(
    db: Db,
    id: string,
    lock = false,
  ): Promise<{
    id: string;
    docTypeId: string;
    workflowId: string;
    number: string | null;
    siteId: string;
    departmentId: string | null;
    creatorId: string;
    status: string;
    currentStep: number | null;
    amount: string | null;
    currency: string | null;
    summary: string;
    payload: Record<string, unknown>;
    version: number;
    revision: number;
    approvalFields: string[];
  } | null> {
    return this.lookupRepo.documentById(db, id, lock);
  }

  async documentOfStep(db: Db, stepId: string): Promise<string | null> {
    return this.lookupRepo.documentOfStep(db, stepId);
  }

  async firstAccountWithRole(db: Db, role: string, siteId: string): Promise<string | null> {
    return this.lookupRepo.firstAccountWithRole(db, role, siteId);
  }

  async accountActive(db: Db, userId: string): Promise<boolean> {
    return this.lookupRepo.accountActive(db, userId);
  }

  async grantedTypeCodes(db: Db, userId: string): Promise<string[]> {
    return this.lookupRepo.grantedTypeCodes(db, userId);
  }

  async documentTypeById(db: Db, id: string): Promise<{ id: string; code: string; formSchema: unknown } | null> {
    return this.lookupRepo.documentTypeById(db, id);
  }

  async currentStepHolder(db: Db, documentId: string): Promise<string | null> {
    return this.lookupRepo.currentStepHolder(db, documentId);
  }

  async accountsWithRole(db: Db, role: string, siteId: string | null): Promise<string[]> {
    return this.lookupRepo.accountsWithRole(db, role, siteId);
  }

  async updateDocumentContent(
    db: Db,
    p: { id: string; amount?: string | null; currency?: string | null; summary?: string; payload?: Record<string, unknown> },
  ): Promise<void> {
    return this.lookupRepo.updateDocumentContent(db, p);
  }

  async typeIdByCode(db: Db, code: string): Promise<string | null> {
    return this.lookupRepo.typeIdByCode(db, code);
  }

  async allTypeCodes(db: Db): Promise<{ code: string; formSchema: unknown }[]> {
    return this.lookupRepo.allTypeCodes(db);
  }

  async statusCodes(db: Db): Promise<string[]> {
    return this.lookupRepo.statusCodes(db);
  }

  async roleCodes(db: Db): Promise<string[]> {
    return this.lookupRepo.roleCodes(db);
  }

  async accountExists(db: Db, id: string): Promise<boolean> {
    return this.lookupRepo.accountExists(db, id);
  }

  async workflowStats(db: Db, ids: readonly string[]): Promise<Map<string, { runs24h: number; failed24h: number; deadSteps: number; lastRunAt: Date | null; lastRunStatus: string | null }>> {
    return this.workflowRepo.workflowStats(db, ids);
  }

  async overview(db: Db): Promise<{ workflows: number; live: number; runs24h: number; failed24h: number; deadSteps: number }> {
    return this.workflowRepo.overview(db);
  }
}
