import type { Db } from '../../db/pool.js';
import type { AutomationDefinition } from '../../../domain/automation-definition.js';
import type { AutomationReason } from '../../../domain/automation-policy.js';
import type { RunCursor, RunStatus, StepFailureStatus, WorkflowStatus } from '../automation-rows.js';
import { AutomationRepository } from './automation-repository.js';
export const __AutomationRepository_recordAttempt: AutomationRepository['recordAttempt'] = async function(this: AutomationRepository, db: Db, p: {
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
    }) {
    return this.runRepo.recordAttempt(db, p);
  };
export const __AutomationRepository_updateWorkflow: AutomationRepository['updateWorkflow'] = async function(this: AutomationRepository, db: Db, id: string, p: { nameEn?: string; nameAr?: string; siteId?: string | null; ownerUserId?: string; actingUserId?: string }) {
    return this.workflowRepo.updateWorkflow(db, id, p);
  };
export const __AutomationRepository_deliveriesOfWorkflow: AutomationRepository['deliveriesOfWorkflow'] = async function(this: AutomationRepository, db: Db, workflowId: string, limit: number) {
    return this.workflowRepo.deliveriesOfWorkflow(db, workflowId, limit);
  };
export const __AutomationRepository_insertWorkflow: AutomationRepository['insertWorkflow'] = async function(this: AutomationRepository, db: Db, p: { nameEn: string; nameAr: string; siteId: string | null; ownerUserId: string; actingUserId: string; createdBy: string }) {
    return this.workflowRepo.insertWorkflow(db, p);
  };
export const __AutomationRepository_insertEvent: AutomationRepository['insertEvent'] = async function(this: AutomationRepository, db: Db, p: { type: string; documentId: string | null; siteId: string | null; actorId: string | null; payload: {[key: string]: unknown}; dedupeKey: string }) {
    return this.runRepo.insertEvent(db, p);
  };
export const __AutomationRepository_insertRun: AutomationRepository['insertRun'] = async function(this: AutomationRepository, db: Db, p: { workflowId: string; versionId: string; eventId: string; documentId: string | null; depth: number; parentRunId: string | null }) {
    return this.runRepo.insertRun(db, p);
  };
export const __AutomationRepository_runs: AutomationRepository['runs'] = async function(this: AutomationRepository, db: Db, filter: { workflowId?: string; status?: string; documentId?: string; limit: number }) {
    return this.runRepo.runs(db, filter);
  };
export const __AutomationRepository_insertStep: AutomationRepository['insertStep'] = async function(this: AutomationRepository, db: Db, p: { runId: string; nodeId: string; nodeKind: string; loopIndex: number; idempotencyKey: string; input: {[key: string]: unknown} }) {
    return this.runRepo.insertStep(db, p);
  };
export const __AutomationRepository_succeedStep: AutomationRepository['succeedStep'] = async function(this: AutomationRepository, db: Db, p: { id: string; output: {[key: string]: unknown} | null; durationMs: number }) {
    return this.runRepo.succeedStep(db, p);
  };
export const __AutomationRepository_failStep: AutomationRepository['failStep'] = async function(this: AutomationRepository, db: Db, p: { id: string; status: StepFailureStatus; error: string; reasonCode: AutomationReason; nextAttemptAt: Date | null; durationMs: number }) {
    return this.runRepo.failStep(db, p);
  };
export const __AutomationRepository_recordDelivery: AutomationRepository['recordDelivery'] = async function(this: AutomationRepository, db: Db, p: { eventId: string; workflowId: string; outcome: 'run' | 'filtered' | 'failed'; reasonCode: AutomationReason | null; runId: string | null }) {
    return this.workflowRepo.recordDelivery(db, p);
  };
export const __AutomationRepository_updateDocumentContent: AutomationRepository['updateDocumentContent'] = async function(this: AutomationRepository, db: Db, p: { id: string; amount?: string | null; currency?: string | null; summary?: string; payload?: {[key: string]: unknown} }) {
    return this.lookupRepo.updateDocumentContent(db, p);
  };
export const __AutomationRepository_listWorkflows: AutomationRepository['listWorkflows'] = async function(this: AutomationRepository, db: Db, includeArchived = false) {
    return this.workflowRepo.listWorkflows(db, includeArchived);
  };

export const __AutomationRepository_workflow: AutomationRepository['workflow'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.workflowRepo.workflow(db, id);
  };

export const __AutomationRepository_setWorkflowStatus: AutomationRepository['setWorkflowStatus'] = async function(this: AutomationRepository, db: Db, id: string, status: WorkflowStatus) {
    return this.workflowRepo.setWorkflowStatus(db, id, status);
  };

export const __AutomationRepository_setCurrentVersion: AutomationRepository['setCurrentVersion'] = async function(this: AutomationRepository, db: Db, id: string, versionId: string) {
    return this.workflowRepo.setCurrentVersion(db, id, versionId);
  };

export const __AutomationRepository_archiveWorkflow: AutomationRepository['archiveWorkflow'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.workflowRepo.archiveWorkflow(db, id);
  };

export const __AutomationRepository_versions: AutomationRepository['versions'] = async function(this: AutomationRepository, db: Db, workflowId: string) {
    return this.workflowRepo.versions(db, workflowId);
  };

export const __AutomationRepository_version: AutomationRepository['version'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.workflowRepo.version(db, id);
  };

export const __AutomationRepository_hasSignatureOnRevision: AutomationRepository['hasSignatureOnRevision'] = async function(this: AutomationRepository, db: Db, documentId: string, revision: number) {
    return this.lookupRepo.hasSignatureOnRevision(db, documentId, revision);
  };

export const __AutomationRepository_latestVersion: AutomationRepository['latestVersion'] = async function(this: AutomationRepository, db: Db, workflowId: string) {
    return this.workflowRepo.latestVersion(db, workflowId);
  };

export const __AutomationRepository_insertVersion: AutomationRepository['insertVersion'] = async function(this: AutomationRepository, db: Db, p: { workflowId: string; definition: AutomationDefinition; createdBy: string }) {
    return this.workflowRepo.insertVersion(db, p);
  };

export const __AutomationRepository_updateDraftVersion: AutomationRepository['updateDraftVersion'] = async function(this: AutomationRepository, db: Db, id: string, definition: AutomationDefinition) {
    return this.workflowRepo.updateDraftVersion(db, id, definition);
  };

export const __AutomationRepository_publishVersion: AutomationRepository['publishVersion'] = async function(this: AutomationRepository, db: Db, p: { workflowId: string; versionId: string; publishedBy: string }) {
    return this.workflowRepo.publishVersion(db, p);
  };

export const __AutomationRepository_replaceTriggerIndex: AutomationRepository['replaceTriggerIndex'] = async function(this: AutomationRepository, db: Db, p: { workflowId: string; versionId: string; types: readonly string[] }) {
    return this.workflowRepo.replaceTriggerIndex(db, p);
  };

export const __AutomationRepository_clearTriggerIndex: AutomationRepository['clearTriggerIndex'] = async function(this: AutomationRepository, db: Db, workflowId: string) {
    return this.workflowRepo.clearTriggerIndex(db, workflowId);
  };

export const __AutomationRepository_subscribers: AutomationRepository['subscribers'] = async function(this: AutomationRepository, db: Db, type: string) {
    return this.workflowRepo.subscribers(db, type);
  };

export const __AutomationRepository_hasSubscriber: AutomationRepository['hasSubscriber'] = async function(this: AutomationRepository, db: Db, type: string) {
    return this.workflowRepo.hasSubscriber(db, type);
  };

export const __AutomationRepository_pendingEvents: AutomationRepository['pendingEvents'] = async function(this: AutomationRepository, db: Db, limit: number) {
    return this.runRepo.pendingEvents(db, limit);
  };

export const __AutomationRepository_event: AutomationRepository['event'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.runRepo.event(db, id);
  };

export const __AutomationRepository_claimEvent: AutomationRepository['claimEvent'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.runRepo.claimEvent(db, id);
  };

export const __AutomationRepository_closeEvent: AutomationRepository['closeEvent'] = async function(this: AutomationRepository, db: Db, id: string, state: 'done' | 'filtered' | 'failed', reasonCode: AutomationReason | null) {
    return this.runRepo.closeEvent(db, id, state, reasonCode);
  };

export const __AutomationRepository_recentEvents: AutomationRepository['recentEvents'] = async function(this: AutomationRepository, db: Db, limit: number) {
    return this.runRepo.recentEvents(db, limit);
  };

export const __AutomationRepository_run: AutomationRepository['run'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.runRepo.run(db, id);
  };

export const __AutomationRepository_setRunDocument: AutomationRepository['setRunDocument'] = async function(this: AutomationRepository, db: Db, id: string, documentId: string) {
    return this.runRepo.setRunDocument(db, id, documentId);
  };

export const __AutomationRepository_setRunCursor: AutomationRepository['setRunCursor'] = async function(this: AutomationRepository, db: Db, id: string, cursor: RunCursor) {
    return this.runRepo.setRunCursor(db, id, cursor);
  };

export const __AutomationRepository_finishRun: AutomationRepository['finishRun'] = async function(this: AutomationRepository, db: Db, id: string, status: RunStatus, reasonCode: AutomationReason | null, error: string | null) {
    return this.runRepo.finishRun(db, id, status, reasonCode, error);
  };

export const __AutomationRepository_setRunStatus: AutomationRepository['setRunStatus'] = async function(this: AutomationRepository, db: Db, id: string, status: RunStatus) {
    return this.runRepo.setRunStatus(db, id, status);
  };

export const __AutomationRepository_requestCancel: AutomationRepository['requestCancel'] = async function(this: AutomationRepository, db: Db, id: string, by: string) {
    return this.runRepo.requestCancel(db, id, by);
  };

export const __AutomationRepository_step: AutomationRepository['step'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.runRepo.step(db, id);
  };

export const __AutomationRepository_stepsOfRun: AutomationRepository['stepsOfRun'] = async function(this: AutomationRepository, db: Db, runId: string) {
    return this.runRepo.stepsOfRun(db, runId);
  };

export const __AutomationRepository_readySteps: AutomationRepository['readySteps'] = async function(this: AutomationRepository, db: Db, limit: number) {
    return this.runRepo.readySteps(db, limit);
  };

export const __AutomationRepository_claimStep: AutomationRepository['claimStep'] = async function(this: AutomationRepository, db: Db, id: string, leaseSeconds: number) {
    return this.runRepo.claimStep(db, id, leaseSeconds);
  };

export const __AutomationRepository_waitStep: AutomationRepository['waitStep'] = async function(this: AutomationRepository, db: Db, p: { id: string; until: Date; durationMs: number; output: {[key: string]: unknown} | null }) {
    return this.runRepo.waitStep(db, p);
  };

export const __AutomationRepository_skipStep: AutomationRepository['skipStep'] = async function(this: AutomationRepository, db: Db, p: { id: string; reasonCode: AutomationReason; detail: string }) {
    return this.runRepo.skipStep(db, p);
  };

export const __AutomationRepository_cancelStep: AutomationRepository['cancelStep'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.runRepo.cancelStep(db, id);
  };

export const __AutomationRepository_reclaimStaleSteps: AutomationRepository['reclaimStaleSteps'] = async function(this: AutomationRepository, db: Db) {
    return this.runRepo.reclaimStaleSteps(db);
  };

export const __AutomationRepository_claimDueWaits: AutomationRepository['claimDueWaits'] = async function(this: AutomationRepository, db: Db, leaseSeconds: number) {
    return this.runRepo.claimDueWaits(db, leaseSeconds);
  };

export const __AutomationRepository_replayStep: AutomationRepository['replayStep'] = async function(this: AutomationRepository, db: Db, p: { id: string; by: string }) {
    return this.runRepo.replayStep(db, p);
  };
