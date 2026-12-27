import type { Db } from '../../db/pool.js';
import type { AutomationDefinition } from '../../../domain/automation-definition.js';
import type { AutomationReason } from '../../../domain/automation-policy.js';
import type { RunCursor, RunStatus, WorkflowStatus } from '../automation-rows.js';
import { AutomationRepository } from './part_0.js';
const __proto_AutomationRepository_recordAttempt: AutomationRepository['recordAttempt'] = async function(this: AutomationRepository, db: Db, p: {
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
try { AutomationRepository.prototype.recordAttempt = __proto_AutomationRepository_recordAttempt; } catch { queueMicrotask(() => { AutomationRepository.prototype.recordAttempt = __proto_AutomationRepository_recordAttempt; }); }
const __proto_AutomationRepository_updateWorkflow: AutomationRepository['updateWorkflow'] = async function(this: AutomationRepository, db: Db, id: string, p: { nameEn?: string; nameAr?: string; siteId?: string | null; ownerUserId?: string; actingUserId?: string }) {
    return this.workflowRepo.updateWorkflow(db, id, p);
  };
try { AutomationRepository.prototype.updateWorkflow = __proto_AutomationRepository_updateWorkflow; } catch { queueMicrotask(() => { AutomationRepository.prototype.updateWorkflow = __proto_AutomationRepository_updateWorkflow; }); }
const __proto_AutomationRepository_deliveriesOfWorkflow: AutomationRepository['deliveriesOfWorkflow'] = async function(this: AutomationRepository, db: Db, workflowId: string, limit: number) {
    return this.workflowRepo.deliveriesOfWorkflow(db, workflowId, limit);
  };
try { AutomationRepository.prototype.deliveriesOfWorkflow = __proto_AutomationRepository_deliveriesOfWorkflow; } catch { queueMicrotask(() => { AutomationRepository.prototype.deliveriesOfWorkflow = __proto_AutomationRepository_deliveriesOfWorkflow; }); }
const __proto_AutomationRepository_insertWorkflow: AutomationRepository['insertWorkflow'] = async function(this: AutomationRepository, db: Db, p: { nameEn: string; nameAr: string; siteId: string | null; ownerUserId: string; actingUserId: string; createdBy: string }) {
    return this.workflowRepo.insertWorkflow(db, p);
  };
try { AutomationRepository.prototype.insertWorkflow = __proto_AutomationRepository_insertWorkflow; } catch { queueMicrotask(() => { AutomationRepository.prototype.insertWorkflow = __proto_AutomationRepository_insertWorkflow; }); }
const __proto_AutomationRepository_insertEvent: AutomationRepository['insertEvent'] = async function(this: AutomationRepository, db: Db, p: { type: string; documentId: string | null; siteId: string | null; actorId: string | null; payload: Record<string, unknown>; dedupeKey: string }) {
    return this.runRepo.insertEvent(db, p);
  };
try { AutomationRepository.prototype.insertEvent = __proto_AutomationRepository_insertEvent; } catch { queueMicrotask(() => { AutomationRepository.prototype.insertEvent = __proto_AutomationRepository_insertEvent; }); }
const __proto_AutomationRepository_insertRun: AutomationRepository['insertRun'] = async function(this: AutomationRepository, db: Db, p: { workflowId: string; versionId: string; eventId: string; documentId: string | null; depth: number; parentRunId: string | null }) {
    return this.runRepo.insertRun(db, p);
  };
try { AutomationRepository.prototype.insertRun = __proto_AutomationRepository_insertRun; } catch { queueMicrotask(() => { AutomationRepository.prototype.insertRun = __proto_AutomationRepository_insertRun; }); }
const __proto_AutomationRepository_runs: AutomationRepository['runs'] = async function(this: AutomationRepository, db: Db, filter: { workflowId?: string; status?: string; documentId?: string; limit: number }) {
    return this.runRepo.runs(db, filter);
  };
try { AutomationRepository.prototype.runs = __proto_AutomationRepository_runs; } catch { queueMicrotask(() => { AutomationRepository.prototype.runs = __proto_AutomationRepository_runs; }); }
const __proto_AutomationRepository_insertStep: AutomationRepository['insertStep'] = async function(this: AutomationRepository, db: Db, p: { runId: string; nodeId: string; nodeKind: string; loopIndex: number; idempotencyKey: string; input: Record<string, unknown> }) {
    return this.runRepo.insertStep(db, p);
  };
try { AutomationRepository.prototype.insertStep = __proto_AutomationRepository_insertStep; } catch { queueMicrotask(() => { AutomationRepository.prototype.insertStep = __proto_AutomationRepository_insertStep; }); }
const __proto_AutomationRepository_succeedStep: AutomationRepository['succeedStep'] = async function(this: AutomationRepository, db: Db, p: { id: string; output: Record<string, unknown> | null; durationMs: number }) {
    return this.runRepo.succeedStep(db, p);
  };
try { AutomationRepository.prototype.succeedStep = __proto_AutomationRepository_succeedStep; } catch { queueMicrotask(() => { AutomationRepository.prototype.succeedStep = __proto_AutomationRepository_succeedStep; }); }
const __proto_AutomationRepository_failStep: AutomationRepository['failStep'] = async function(this: AutomationRepository, db: Db, p: { id: string; status: 'failed' | 'dead'; error: string; reasonCode: AutomationReason; nextAttemptAt: Date | null; durationMs: number }) {
    return this.runRepo.failStep(db, p);
  };
try { AutomationRepository.prototype.failStep = __proto_AutomationRepository_failStep; } catch { queueMicrotask(() => { AutomationRepository.prototype.failStep = __proto_AutomationRepository_failStep; }); }
const __proto_AutomationRepository_recordDelivery: AutomationRepository['recordDelivery'] = async function(this: AutomationRepository, db: Db, p: { eventId: string; workflowId: string; outcome: 'run' | 'filtered' | 'failed'; reasonCode: AutomationReason | null; runId: string | null }) {
    return this.workflowRepo.recordDelivery(db, p);
  };
try { AutomationRepository.prototype.recordDelivery = __proto_AutomationRepository_recordDelivery; } catch { queueMicrotask(() => { AutomationRepository.prototype.recordDelivery = __proto_AutomationRepository_recordDelivery; }); }
const __proto_AutomationRepository_updateDocumentContent: AutomationRepository['updateDocumentContent'] = async function(this: AutomationRepository, db: Db, p: { id: string; amount?: string | null; currency?: string | null; summary?: string; payload?: Record<string, unknown> }) {
    return this.lookupRepo.updateDocumentContent(db, p);
  };
try { AutomationRepository.prototype.updateDocumentContent = __proto_AutomationRepository_updateDocumentContent; } catch { queueMicrotask(() => { AutomationRepository.prototype.updateDocumentContent = __proto_AutomationRepository_updateDocumentContent; }); }
const __proto_AutomationRepository_listWorkflows: AutomationRepository['listWorkflows'] = async function(this: AutomationRepository, db: Db, includeArchived = false) {
    return this.workflowRepo.listWorkflows(db, includeArchived);
  };
try { AutomationRepository.prototype.listWorkflows = __proto_AutomationRepository_listWorkflows; } catch { queueMicrotask(() => { AutomationRepository.prototype.listWorkflows = __proto_AutomationRepository_listWorkflows; }); }

const __proto_AutomationRepository_workflow: AutomationRepository['workflow'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.workflowRepo.workflow(db, id);
  };
try { AutomationRepository.prototype.workflow = __proto_AutomationRepository_workflow; } catch { queueMicrotask(() => { AutomationRepository.prototype.workflow = __proto_AutomationRepository_workflow; }); }

const __proto_AutomationRepository_setWorkflowStatus: AutomationRepository['setWorkflowStatus'] = async function(this: AutomationRepository, db: Db, id: string, status: WorkflowStatus) {
    return this.workflowRepo.setWorkflowStatus(db, id, status);
  };
try { AutomationRepository.prototype.setWorkflowStatus = __proto_AutomationRepository_setWorkflowStatus; } catch { queueMicrotask(() => { AutomationRepository.prototype.setWorkflowStatus = __proto_AutomationRepository_setWorkflowStatus; }); }

const __proto_AutomationRepository_setCurrentVersion: AutomationRepository['setCurrentVersion'] = async function(this: AutomationRepository, db: Db, id: string, versionId: string) {
    return this.workflowRepo.setCurrentVersion(db, id, versionId);
  };
try { AutomationRepository.prototype.setCurrentVersion = __proto_AutomationRepository_setCurrentVersion; } catch { queueMicrotask(() => { AutomationRepository.prototype.setCurrentVersion = __proto_AutomationRepository_setCurrentVersion; }); }

const __proto_AutomationRepository_archiveWorkflow: AutomationRepository['archiveWorkflow'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.workflowRepo.archiveWorkflow(db, id);
  };
try { AutomationRepository.prototype.archiveWorkflow = __proto_AutomationRepository_archiveWorkflow; } catch { queueMicrotask(() => { AutomationRepository.prototype.archiveWorkflow = __proto_AutomationRepository_archiveWorkflow; }); }

const __proto_AutomationRepository_versions: AutomationRepository['versions'] = async function(this: AutomationRepository, db: Db, workflowId: string) {
    return this.workflowRepo.versions(db, workflowId);
  };
try { AutomationRepository.prototype.versions = __proto_AutomationRepository_versions; } catch { queueMicrotask(() => { AutomationRepository.prototype.versions = __proto_AutomationRepository_versions; }); }

const __proto_AutomationRepository_version: AutomationRepository['version'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.workflowRepo.version(db, id);
  };
try { AutomationRepository.prototype.version = __proto_AutomationRepository_version; } catch { queueMicrotask(() => { AutomationRepository.prototype.version = __proto_AutomationRepository_version; }); }

const __proto_AutomationRepository_hasSignatureOnRevision: AutomationRepository['hasSignatureOnRevision'] = async function(this: AutomationRepository, db: Db, documentId: string, revision: number) {
    return this.lookupRepo.hasSignatureOnRevision(db, documentId, revision);
  };
try { AutomationRepository.prototype.hasSignatureOnRevision = __proto_AutomationRepository_hasSignatureOnRevision; } catch { queueMicrotask(() => { AutomationRepository.prototype.hasSignatureOnRevision = __proto_AutomationRepository_hasSignatureOnRevision; }); }

const __proto_AutomationRepository_latestVersion: AutomationRepository['latestVersion'] = async function(this: AutomationRepository, db: Db, workflowId: string) {
    return this.workflowRepo.latestVersion(db, workflowId);
  };
try { AutomationRepository.prototype.latestVersion = __proto_AutomationRepository_latestVersion; } catch { queueMicrotask(() => { AutomationRepository.prototype.latestVersion = __proto_AutomationRepository_latestVersion; }); }

const __proto_AutomationRepository_insertVersion: AutomationRepository['insertVersion'] = async function(this: AutomationRepository, db: Db, p: { workflowId: string; definition: AutomationDefinition; createdBy: string }) {
    return this.workflowRepo.insertVersion(db, p);
  };
try { AutomationRepository.prototype.insertVersion = __proto_AutomationRepository_insertVersion; } catch { queueMicrotask(() => { AutomationRepository.prototype.insertVersion = __proto_AutomationRepository_insertVersion; }); }

const __proto_AutomationRepository_updateDraftVersion: AutomationRepository['updateDraftVersion'] = async function(this: AutomationRepository, db: Db, id: string, definition: AutomationDefinition) {
    return this.workflowRepo.updateDraftVersion(db, id, definition);
  };
try { AutomationRepository.prototype.updateDraftVersion = __proto_AutomationRepository_updateDraftVersion; } catch { queueMicrotask(() => { AutomationRepository.prototype.updateDraftVersion = __proto_AutomationRepository_updateDraftVersion; }); }

const __proto_AutomationRepository_publishVersion: AutomationRepository['publishVersion'] = async function(this: AutomationRepository, db: Db, p: { workflowId: string; versionId: string; publishedBy: string }) {
    return this.workflowRepo.publishVersion(db, p);
  };
try { AutomationRepository.prototype.publishVersion = __proto_AutomationRepository_publishVersion; } catch { queueMicrotask(() => { AutomationRepository.prototype.publishVersion = __proto_AutomationRepository_publishVersion; }); }

const __proto_AutomationRepository_replaceTriggerIndex: AutomationRepository['replaceTriggerIndex'] = async function(this: AutomationRepository, db: Db, p: { workflowId: string; versionId: string; types: readonly string[] }) {
    return this.workflowRepo.replaceTriggerIndex(db, p);
  };
try { AutomationRepository.prototype.replaceTriggerIndex = __proto_AutomationRepository_replaceTriggerIndex; } catch { queueMicrotask(() => { AutomationRepository.prototype.replaceTriggerIndex = __proto_AutomationRepository_replaceTriggerIndex; }); }

const __proto_AutomationRepository_clearTriggerIndex: AutomationRepository['clearTriggerIndex'] = async function(this: AutomationRepository, db: Db, workflowId: string) {
    return this.workflowRepo.clearTriggerIndex(db, workflowId);
  };
try { AutomationRepository.prototype.clearTriggerIndex = __proto_AutomationRepository_clearTriggerIndex; } catch { queueMicrotask(() => { AutomationRepository.prototype.clearTriggerIndex = __proto_AutomationRepository_clearTriggerIndex; }); }

const __proto_AutomationRepository_subscribers: AutomationRepository['subscribers'] = async function(this: AutomationRepository, db: Db, type: string) {
    return this.workflowRepo.subscribers(db, type);
  };
try { AutomationRepository.prototype.subscribers = __proto_AutomationRepository_subscribers; } catch { queueMicrotask(() => { AutomationRepository.prototype.subscribers = __proto_AutomationRepository_subscribers; }); }

const __proto_AutomationRepository_hasSubscriber: AutomationRepository['hasSubscriber'] = async function(this: AutomationRepository, db: Db, type: string) {
    return this.workflowRepo.hasSubscriber(db, type);
  };
try { AutomationRepository.prototype.hasSubscriber = __proto_AutomationRepository_hasSubscriber; } catch { queueMicrotask(() => { AutomationRepository.prototype.hasSubscriber = __proto_AutomationRepository_hasSubscriber; }); }

const __proto_AutomationRepository_pendingEvents: AutomationRepository['pendingEvents'] = async function(this: AutomationRepository, db: Db, limit: number) {
    return this.runRepo.pendingEvents(db, limit);
  };
try { AutomationRepository.prototype.pendingEvents = __proto_AutomationRepository_pendingEvents; } catch { queueMicrotask(() => { AutomationRepository.prototype.pendingEvents = __proto_AutomationRepository_pendingEvents; }); }

const __proto_AutomationRepository_event: AutomationRepository['event'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.runRepo.event(db, id);
  };
try { AutomationRepository.prototype.event = __proto_AutomationRepository_event; } catch { queueMicrotask(() => { AutomationRepository.prototype.event = __proto_AutomationRepository_event; }); }

const __proto_AutomationRepository_claimEvent: AutomationRepository['claimEvent'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.runRepo.claimEvent(db, id);
  };
try { AutomationRepository.prototype.claimEvent = __proto_AutomationRepository_claimEvent; } catch { queueMicrotask(() => { AutomationRepository.prototype.claimEvent = __proto_AutomationRepository_claimEvent; }); }

const __proto_AutomationRepository_closeEvent: AutomationRepository['closeEvent'] = async function(this: AutomationRepository, db: Db, id: string, state: 'done' | 'filtered' | 'failed', reasonCode: AutomationReason | null) {
    return this.runRepo.closeEvent(db, id, state, reasonCode);
  };
try { AutomationRepository.prototype.closeEvent = __proto_AutomationRepository_closeEvent; } catch { queueMicrotask(() => { AutomationRepository.prototype.closeEvent = __proto_AutomationRepository_closeEvent; }); }

const __proto_AutomationRepository_recentEvents: AutomationRepository['recentEvents'] = async function(this: AutomationRepository, db: Db, limit: number) {
    return this.runRepo.recentEvents(db, limit);
  };
try { AutomationRepository.prototype.recentEvents = __proto_AutomationRepository_recentEvents; } catch { queueMicrotask(() => { AutomationRepository.prototype.recentEvents = __proto_AutomationRepository_recentEvents; }); }

const __proto_AutomationRepository_run: AutomationRepository['run'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.runRepo.run(db, id);
  };
try { AutomationRepository.prototype.run = __proto_AutomationRepository_run; } catch { queueMicrotask(() => { AutomationRepository.prototype.run = __proto_AutomationRepository_run; }); }

const __proto_AutomationRepository_setRunDocument: AutomationRepository['setRunDocument'] = async function(this: AutomationRepository, db: Db, id: string, documentId: string) {
    return this.runRepo.setRunDocument(db, id, documentId);
  };
try { AutomationRepository.prototype.setRunDocument = __proto_AutomationRepository_setRunDocument; } catch { queueMicrotask(() => { AutomationRepository.prototype.setRunDocument = __proto_AutomationRepository_setRunDocument; }); }

const __proto_AutomationRepository_setRunCursor: AutomationRepository['setRunCursor'] = async function(this: AutomationRepository, db: Db, id: string, cursor: RunCursor) {
    return this.runRepo.setRunCursor(db, id, cursor);
  };
try { AutomationRepository.prototype.setRunCursor = __proto_AutomationRepository_setRunCursor; } catch { queueMicrotask(() => { AutomationRepository.prototype.setRunCursor = __proto_AutomationRepository_setRunCursor; }); }

const __proto_AutomationRepository_finishRun: AutomationRepository['finishRun'] = async function(this: AutomationRepository, db: Db, id: string, status: RunStatus, reasonCode: AutomationReason | null, error: string | null) {
    return this.runRepo.finishRun(db, id, status, reasonCode, error);
  };
try { AutomationRepository.prototype.finishRun = __proto_AutomationRepository_finishRun; } catch { queueMicrotask(() => { AutomationRepository.prototype.finishRun = __proto_AutomationRepository_finishRun; }); }

const __proto_AutomationRepository_setRunStatus: AutomationRepository['setRunStatus'] = async function(this: AutomationRepository, db: Db, id: string, status: RunStatus) {
    return this.runRepo.setRunStatus(db, id, status);
  };
try { AutomationRepository.prototype.setRunStatus = __proto_AutomationRepository_setRunStatus; } catch { queueMicrotask(() => { AutomationRepository.prototype.setRunStatus = __proto_AutomationRepository_setRunStatus; }); }

const __proto_AutomationRepository_requestCancel: AutomationRepository['requestCancel'] = async function(this: AutomationRepository, db: Db, id: string, by: string) {
    return this.runRepo.requestCancel(db, id, by);
  };
try { AutomationRepository.prototype.requestCancel = __proto_AutomationRepository_requestCancel; } catch { queueMicrotask(() => { AutomationRepository.prototype.requestCancel = __proto_AutomationRepository_requestCancel; }); }

const __proto_AutomationRepository_step: AutomationRepository['step'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.runRepo.step(db, id);
  };
try { AutomationRepository.prototype.step = __proto_AutomationRepository_step; } catch { queueMicrotask(() => { AutomationRepository.prototype.step = __proto_AutomationRepository_step; }); }

const __proto_AutomationRepository_stepsOfRun: AutomationRepository['stepsOfRun'] = async function(this: AutomationRepository, db: Db, runId: string) {
    return this.runRepo.stepsOfRun(db, runId);
  };
try { AutomationRepository.prototype.stepsOfRun = __proto_AutomationRepository_stepsOfRun; } catch { queueMicrotask(() => { AutomationRepository.prototype.stepsOfRun = __proto_AutomationRepository_stepsOfRun; }); }

const __proto_AutomationRepository_readySteps: AutomationRepository['readySteps'] = async function(this: AutomationRepository, db: Db, limit: number) {
    return this.runRepo.readySteps(db, limit);
  };
try { AutomationRepository.prototype.readySteps = __proto_AutomationRepository_readySteps; } catch { queueMicrotask(() => { AutomationRepository.prototype.readySteps = __proto_AutomationRepository_readySteps; }); }

const __proto_AutomationRepository_claimStep: AutomationRepository['claimStep'] = async function(this: AutomationRepository, db: Db, id: string, leaseSeconds: number) {
    return this.runRepo.claimStep(db, id, leaseSeconds);
  };
try { AutomationRepository.prototype.claimStep = __proto_AutomationRepository_claimStep; } catch { queueMicrotask(() => { AutomationRepository.prototype.claimStep = __proto_AutomationRepository_claimStep; }); }

const __proto_AutomationRepository_waitStep: AutomationRepository['waitStep'] = async function(this: AutomationRepository, db: Db, p: { id: string; until: Date; durationMs: number; output: Record<string, unknown> | null }) {
    return this.runRepo.waitStep(db, p);
  };
try { AutomationRepository.prototype.waitStep = __proto_AutomationRepository_waitStep; } catch { queueMicrotask(() => { AutomationRepository.prototype.waitStep = __proto_AutomationRepository_waitStep; }); }

const __proto_AutomationRepository_skipStep: AutomationRepository['skipStep'] = async function(this: AutomationRepository, db: Db, p: { id: string; reasonCode: AutomationReason; detail: string }) {
    return this.runRepo.skipStep(db, p);
  };
try { AutomationRepository.prototype.skipStep = __proto_AutomationRepository_skipStep; } catch { queueMicrotask(() => { AutomationRepository.prototype.skipStep = __proto_AutomationRepository_skipStep; }); }

const __proto_AutomationRepository_cancelStep: AutomationRepository['cancelStep'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.runRepo.cancelStep(db, id);
  };
try { AutomationRepository.prototype.cancelStep = __proto_AutomationRepository_cancelStep; } catch { queueMicrotask(() => { AutomationRepository.prototype.cancelStep = __proto_AutomationRepository_cancelStep; }); }

const __proto_AutomationRepository_reclaimStaleSteps: AutomationRepository['reclaimStaleSteps'] = async function(this: AutomationRepository, db: Db) {
    return this.runRepo.reclaimStaleSteps(db);
  };
try { AutomationRepository.prototype.reclaimStaleSteps = __proto_AutomationRepository_reclaimStaleSteps; } catch { queueMicrotask(() => { AutomationRepository.prototype.reclaimStaleSteps = __proto_AutomationRepository_reclaimStaleSteps; }); }

const __proto_AutomationRepository_claimDueWaits: AutomationRepository['claimDueWaits'] = async function(this: AutomationRepository, db: Db, leaseSeconds: number) {
    return this.runRepo.claimDueWaits(db, leaseSeconds);
  };
try { AutomationRepository.prototype.claimDueWaits = __proto_AutomationRepository_claimDueWaits; } catch { queueMicrotask(() => { AutomationRepository.prototype.claimDueWaits = __proto_AutomationRepository_claimDueWaits; }); }

const __proto_AutomationRepository_replayStep: AutomationRepository['replayStep'] = async function(this: AutomationRepository, db: Db, p: { id: string; by: string }) {
    return this.runRepo.replayStep(db, p);
  };
try { AutomationRepository.prototype.replayStep = __proto_AutomationRepository_replayStep; } catch { queueMicrotask(() => { AutomationRepository.prototype.replayStep = __proto_AutomationRepository_replayStep; }); }
