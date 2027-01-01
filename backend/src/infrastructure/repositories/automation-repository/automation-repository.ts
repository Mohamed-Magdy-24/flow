import { __AutomationRepository_holdStep as __delegate_AutomationRepository_holdStep } from './wait-writes.js';
import { __AutomationRepository_recordAttempt as __delegate_AutomationRepository_recordAttempt, __AutomationRepository_updateWorkflow as __delegate_AutomationRepository_updateWorkflow, __AutomationRepository_deliveriesOfWorkflow as __delegate_AutomationRepository_deliveriesOfWorkflow, __AutomationRepository_insertWorkflow as __delegate_AutomationRepository_insertWorkflow, __AutomationRepository_insertEvent as __delegate_AutomationRepository_insertEvent, __AutomationRepository_insertRun as __delegate_AutomationRepository_insertRun, __AutomationRepository_runs as __delegate_AutomationRepository_runs, __AutomationRepository_insertStep as __delegate_AutomationRepository_insertStep, __AutomationRepository_succeedStep as __delegate_AutomationRepository_succeedStep, __AutomationRepository_failStep as __delegate_AutomationRepository_failStep, __AutomationRepository_recordDelivery as __delegate_AutomationRepository_recordDelivery, __AutomationRepository_updateDocumentContent as __delegate_AutomationRepository_updateDocumentContent, __AutomationRepository_listWorkflows as __delegate_AutomationRepository_listWorkflows, __AutomationRepository_workflow as __delegate_AutomationRepository_workflow, __AutomationRepository_setWorkflowStatus as __delegate_AutomationRepository_setWorkflowStatus, __AutomationRepository_setCurrentVersion as __delegate_AutomationRepository_setCurrentVersion, __AutomationRepository_archiveWorkflow as __delegate_AutomationRepository_archiveWorkflow, __AutomationRepository_versions as __delegate_AutomationRepository_versions, __AutomationRepository_version as __delegate_AutomationRepository_version, __AutomationRepository_hasSignatureOnRevision as __delegate_AutomationRepository_hasSignatureOnRevision, __AutomationRepository_latestVersion as __delegate_AutomationRepository_latestVersion, __AutomationRepository_insertVersion as __delegate_AutomationRepository_insertVersion, __AutomationRepository_updateDraftVersion as __delegate_AutomationRepository_updateDraftVersion, __AutomationRepository_publishVersion as __delegate_AutomationRepository_publishVersion, __AutomationRepository_replaceTriggerIndex as __delegate_AutomationRepository_replaceTriggerIndex, __AutomationRepository_clearTriggerIndex as __delegate_AutomationRepository_clearTriggerIndex, __AutomationRepository_subscribers as __delegate_AutomationRepository_subscribers, __AutomationRepository_hasSubscriber as __delegate_AutomationRepository_hasSubscriber, __AutomationRepository_pendingEvents as __delegate_AutomationRepository_pendingEvents, __AutomationRepository_event as __delegate_AutomationRepository_event, __AutomationRepository_claimEvent as __delegate_AutomationRepository_claimEvent, __AutomationRepository_closeEvent as __delegate_AutomationRepository_closeEvent, __AutomationRepository_recentEvents as __delegate_AutomationRepository_recentEvents, __AutomationRepository_run as __delegate_AutomationRepository_run, __AutomationRepository_setRunDocument as __delegate_AutomationRepository_setRunDocument, __AutomationRepository_setRunCursor as __delegate_AutomationRepository_setRunCursor, __AutomationRepository_finishRun as __delegate_AutomationRepository_finishRun, __AutomationRepository_setRunStatus as __delegate_AutomationRepository_setRunStatus, __AutomationRepository_requestCancel as __delegate_AutomationRepository_requestCancel, __AutomationRepository_step as __delegate_AutomationRepository_step, __AutomationRepository_stepsOfRun as __delegate_AutomationRepository_stepsOfRun, __AutomationRepository_readySteps as __delegate_AutomationRepository_readySteps, __AutomationRepository_claimStep as __delegate_AutomationRepository_claimStep, __AutomationRepository_waitStep as __delegate_AutomationRepository_waitStep, __AutomationRepository_skipStep as __delegate_AutomationRepository_skipStep, __AutomationRepository_cancelStep as __delegate_AutomationRepository_cancelStep, __AutomationRepository_reclaimStaleSteps as __delegate_AutomationRepository_reclaimStaleSteps, __AutomationRepository_claimDueWaits as __delegate_AutomationRepository_claimDueWaits,  __AutomationRepository_replayStep as __delegate_AutomationRepository_replayStep } from './workflow-run-and-delivery-writes.js';
import { __AutomationRepository_attemptsOfStep as __delegate_AutomationRepository_attemptsOfStep, __AutomationRepository_lockRun as __delegate_AutomationRepository_lockRun } from './step-attempts-and-locking.js';
import type { Db } from '../../db/pool.js';
import type { AutomationDefinition } from '../../../domain/automation-definition.js';
import type { AutomationReason } from '../../../domain/automation-policy.js';
import { AutomationLookupRepository } from '../automation-lookup-repository.js';
import { AutomationRunRepository } from '../automation-run-repository.js';
import { AutomationWorkflowRepository } from '../automation-workflow-repository.js';
import type { AttemptRow, EventRow, RunCursor, RunRow, RunStatus, StepFailureStatus, StepRow, VersionRow, WorkflowRow, WorkflowStatus } from '../automation-rows.js';

export class AutomationRepository {
 readonly workflowRepo = new AutomationWorkflowRepository();
 readonly runRepo = new AutomationRunRepository();
 readonly lookupRepo = new AutomationLookupRepository();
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
async documentTypeByCode(db: Db, code: string): Promise<{ id: string; code: string; workflowId: string; nameEn: string; nameAr: string; formSchema: unknown } | null> {
    return this.lookupRepo.documentTypeByCode(db, code);
  }
async userName(db: Db, id: string): Promise<string | null> {
    return this.lookupRepo.userName(db, id);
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

  documentById(db: Db, id: string, lock?: boolean): Promise<{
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
    payload: {[key: string]: unknown};
    version: number;
    revision: number;
    approvalFields: string[];
  } | null> { return __AutomationRepository_documentById.call(this, db, id, lock); }
  recordAttempt(db: Db, p: {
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
    }): Promise<void> { return __delegate_AutomationRepository_recordAttempt.call(this, db, p); }
  updateWorkflow(db: Db, id: string, p: { nameEn?: string; nameAr?: string; siteId?: string | null; ownerUserId?: string; actingUserId?: string }): Promise<void> { return __delegate_AutomationRepository_updateWorkflow.call(this, db, id, p); }
  deliveriesOfWorkflow(db: Db, workflowId: string, limit: number): Promise<{ eventId: string; type: string; outcome: string; reasonCode: string | null; runId: string | null; at: Date }[]> { return __delegate_AutomationRepository_deliveriesOfWorkflow.call(this, db, workflowId, limit); }
  insertWorkflow(db: Db, p: { nameEn: string; nameAr: string; siteId: string | null; ownerUserId: string; actingUserId: string; createdBy: string }): Promise<WorkflowRow> { return __delegate_AutomationRepository_insertWorkflow.call(this, db, p); }
  insertEvent(db: Db, p: { type: string; documentId: string | null; siteId: string | null; actorId: string | null; payload: {[key: string]: unknown}; dedupeKey: string }): Promise<string | null> { return __delegate_AutomationRepository_insertEvent.call(this, db, p); }
  insertRun(db: Db, p: { workflowId: string; versionId: string; eventId: string; documentId: string | null; depth: number; parentRunId: string | null }): Promise<string | null> { return __delegate_AutomationRepository_insertRun.call(this, db, p); }
  runs(db: Db, filter: { workflowId?: string; status?: string; documentId?: string; limit: number }): Promise<RunRow[]> { return __delegate_AutomationRepository_runs.call(this, db, filter); }
  insertStep(db: Db, p: { runId: string; nodeId: string; nodeKind: string; loopIndex: number; idempotencyKey: string; input: {[key: string]: unknown} }): Promise<StepRow> { return __delegate_AutomationRepository_insertStep.call(this, db, p); }
  succeedStep(db: Db, p: { id: string; output: {[key: string]: unknown} | null; durationMs: number }): Promise<void> { return __delegate_AutomationRepository_succeedStep.call(this, db, p); }
  failStep(db: Db, p: { id: string; status: StepFailureStatus; error: string; reasonCode: AutomationReason; nextAttemptAt: Date | null; durationMs: number }): Promise<void> { return __delegate_AutomationRepository_failStep.call(this, db, p); }
  recordDelivery(db: Db, p: { eventId: string; workflowId: string; outcome: 'run' | 'filtered' | 'failed'; reasonCode: AutomationReason | null; runId: string | null }): Promise<boolean> { return __delegate_AutomationRepository_recordDelivery.call(this, db, p); }
  updateDocumentContent(db: Db, p: { id: string; amount?: string | null; currency?: string | null; summary?: string; payload?: {[key: string]: unknown} }): Promise<void> { return __delegate_AutomationRepository_updateDocumentContent.call(this, db, p); }
  listWorkflows(db: Db, includeArchived?: boolean): Promise<WorkflowRow[]> { return __delegate_AutomationRepository_listWorkflows.call(this, db, includeArchived); }
  workflow(db: Db, id: string): Promise<WorkflowRow | null> { return __delegate_AutomationRepository_workflow.call(this, db, id); }
  setWorkflowStatus(db: Db, id: string, status: WorkflowStatus): Promise<void> { return __delegate_AutomationRepository_setWorkflowStatus.call(this, db, id, status); }
  setCurrentVersion(db: Db, id: string, versionId: string): Promise<void> { return __delegate_AutomationRepository_setCurrentVersion.call(this, db, id, versionId); }
  archiveWorkflow(db: Db, id: string): Promise<void> { return __delegate_AutomationRepository_archiveWorkflow.call(this, db, id); }
  versions(db: Db, workflowId: string): Promise<VersionRow[]> { return __delegate_AutomationRepository_versions.call(this, db, workflowId); }
  version(db: Db, id: string): Promise<VersionRow | null> { return __delegate_AutomationRepository_version.call(this, db, id); }
  hasSignatureOnRevision(db: Db, documentId: string, revision: number): Promise<boolean> { return __delegate_AutomationRepository_hasSignatureOnRevision.call(this, db, documentId, revision); }
  latestVersion(db: Db, workflowId: string): Promise<VersionRow | null> { return __delegate_AutomationRepository_latestVersion.call(this, db, workflowId); }
  insertVersion(db: Db, p: { workflowId: string; definition: AutomationDefinition; createdBy: string }): Promise<VersionRow> { return __delegate_AutomationRepository_insertVersion.call(this, db, p); }
  updateDraftVersion(db: Db, id: string, definition: AutomationDefinition): Promise<void> { return __delegate_AutomationRepository_updateDraftVersion.call(this, db, id, definition); }
  publishVersion(db: Db, p: { workflowId: string; versionId: string; publishedBy: string }): Promise<void> { return __delegate_AutomationRepository_publishVersion.call(this, db, p); }
  replaceTriggerIndex(db: Db, p: { workflowId: string; versionId: string; types: readonly string[] }): Promise<void> { return __delegate_AutomationRepository_replaceTriggerIndex.call(this, db, p); }
  clearTriggerIndex(db: Db, workflowId: string): Promise<void> { return __delegate_AutomationRepository_clearTriggerIndex.call(this, db, workflowId); }
  subscribers(db: Db, type: string): Promise<{ workflowId: string; versionId: string }[]> { return __delegate_AutomationRepository_subscribers.call(this, db, type); }
  hasSubscriber(db: Db, type: string): Promise<boolean> { return __delegate_AutomationRepository_hasSubscriber.call(this, db, type); }
  pendingEvents(db: Db, limit: number): Promise<EventRow[]> { return __delegate_AutomationRepository_pendingEvents.call(this, db, limit); }
  event(db: Db, id: string): Promise<EventRow | null> { return __delegate_AutomationRepository_event.call(this, db, id); }
  claimEvent(db: Db, id: string): Promise<boolean> { return __delegate_AutomationRepository_claimEvent.call(this, db, id); }
  closeEvent(db: Db, id: string, state: 'done' | 'filtered' | 'failed', reasonCode: AutomationReason | null): Promise<void> { return __delegate_AutomationRepository_closeEvent.call(this, db, id, state, reasonCode); }
  recentEvents(db: Db, limit: number): Promise<EventRow[]> { return __delegate_AutomationRepository_recentEvents.call(this, db, limit); }
  run(db: Db, id: string): Promise<RunRow | null> { return __delegate_AutomationRepository_run.call(this, db, id); }
  setRunDocument(db: Db, id: string, documentId: string): Promise<void> { return __delegate_AutomationRepository_setRunDocument.call(this, db, id, documentId); }
  setRunCursor(db: Db, id: string, cursor: RunCursor): Promise<void> { return __delegate_AutomationRepository_setRunCursor.call(this, db, id, cursor); }
  finishRun(db: Db, id: string, status: RunStatus, reasonCode: AutomationReason | null, error: string | null): Promise<void> { return __delegate_AutomationRepository_finishRun.call(this, db, id, status, reasonCode, error); }
  setRunStatus(db: Db, id: string, status: RunStatus): Promise<void> { return __delegate_AutomationRepository_setRunStatus.call(this, db, id, status); }
  requestCancel(db: Db, id: string, by: string): Promise<void> { return __delegate_AutomationRepository_requestCancel.call(this, db, id, by); }
  step(db: Db, id: string): Promise<StepRow | null> { return __delegate_AutomationRepository_step.call(this, db, id); }
  stepsOfRun(db: Db, runId: string): Promise<StepRow[]> { return __delegate_AutomationRepository_stepsOfRun.call(this, db, runId); }
  readySteps(db: Db, limit: number): Promise<string[]> { return __delegate_AutomationRepository_readySteps.call(this, db, limit); }
  claimStep(db: Db, id: string, leaseSeconds: number): Promise<StepRow | null> { return __delegate_AutomationRepository_claimStep.call(this, db, id, leaseSeconds); }
  waitStep(db: Db, p: { id: string; until: Date; durationMs: number; output: {[key: string]: unknown} | null }): Promise<void> { return __delegate_AutomationRepository_waitStep.call(this, db, p); }
  skipStep(db: Db, p: { id: string; reasonCode: AutomationReason; detail: string }): Promise<void> { return __delegate_AutomationRepository_skipStep.call(this, db, p); }
  cancelStep(db: Db, id: string): Promise<void> { return __delegate_AutomationRepository_cancelStep.call(this, db, id); }
  reclaimStaleSteps(db: Db): Promise<string[]> { return __delegate_AutomationRepository_reclaimStaleSteps.call(this, db); }
  claimDueWaits(db: Db, leaseSeconds: number): Promise<{ id: string; runId: string }[]> { return __delegate_AutomationRepository_claimDueWaits.call(this, db, leaseSeconds); }
  holdStep(db: Db, p: { id: string; nextLookAt: Date; output: {[key: string]: unknown} | null }): Promise<void> { return __delegate_AutomationRepository_holdStep.call(this, db, p); }
  replayStep(db: Db, p: { id: string; by: string }): Promise<boolean> { return __delegate_AutomationRepository_replayStep.call(this, db, p); }
  attemptsOfStep(db: Db, stepId: string): Promise<AttemptRow[]> { return __delegate_AutomationRepository_attemptsOfStep.call(this, db, stepId); }
  lockRun(db: Db, id: string): Promise<RunRow | null> { return __delegate_AutomationRepository_lockRun.call(this, db, id); }
}


export const __AutomationRepository_documentById: AutomationRepository['documentById'] = async function(this: AutomationRepository, db: Db, id: string, lock = false) {
    return this.lookupRepo.documentById(db, id, lock);
  };
