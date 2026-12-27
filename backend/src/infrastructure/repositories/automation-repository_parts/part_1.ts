import type { Db } from '../../db/pool.js';
import type { AutomationDefinition } from '../../../domain/automation-definition.js';
import type { AutomationReason } from '../../../domain/automation-policy.js';
import type { RunCursor, RunStatus, WorkflowStatus } from '../automation-rows.js';
import { AutomationRepository } from './part_0.js';
AutomationRepository.prototype.recordAttempt = async function(this: AutomationRepository, db: Db, p: {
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
AutomationRepository.prototype.updateWorkflow = async function(this: AutomationRepository, db: Db, id: string, p: { nameEn?: string; nameAr?: string; siteId?: string | null; ownerUserId?: string; actingUserId?: string }) {
    return this.workflowRepo.updateWorkflow(db, id, p);
  };
AutomationRepository.prototype.deliveriesOfWorkflow = async function(this: AutomationRepository, db: Db, workflowId: string, limit: number) {
    return this.workflowRepo.deliveriesOfWorkflow(db, workflowId, limit);
  };
AutomationRepository.prototype.insertWorkflow = async function(this: AutomationRepository, db: Db, p: { nameEn: string; nameAr: string; siteId: string | null; ownerUserId: string; actingUserId: string; createdBy: string }) {
    return this.workflowRepo.insertWorkflow(db, p);
  };
AutomationRepository.prototype.insertEvent = async function(this: AutomationRepository, db: Db, p: { type: string; documentId: string | null; siteId: string | null; actorId: string | null; payload: Record<string, unknown>; dedupeKey: string }) {
    return this.runRepo.insertEvent(db, p);
  };
AutomationRepository.prototype.insertRun = async function(this: AutomationRepository, db: Db, p: { workflowId: string; versionId: string; eventId: string; documentId: string | null; depth: number; parentRunId: string | null }) {
    return this.runRepo.insertRun(db, p);
  };
AutomationRepository.prototype.runs = async function(this: AutomationRepository, db: Db, filter: { workflowId?: string; status?: string; documentId?: string; limit: number }) {
    return this.runRepo.runs(db, filter);
  };
AutomationRepository.prototype.insertStep = async function(this: AutomationRepository, db: Db, p: { runId: string; nodeId: string; nodeKind: string; loopIndex: number; idempotencyKey: string; input: Record<string, unknown> }) {
    return this.runRepo.insertStep(db, p);
  };
AutomationRepository.prototype.succeedStep = async function(this: AutomationRepository, db: Db, p: { id: string; output: Record<string, unknown> | null; durationMs: number }) {
    return this.runRepo.succeedStep(db, p);
  };
AutomationRepository.prototype.failStep = async function(this: AutomationRepository, db: Db, p: { id: string; status: 'failed' | 'dead'; error: string; reasonCode: AutomationReason; nextAttemptAt: Date | null; durationMs: number }) {
    return this.runRepo.failStep(db, p);
  };
AutomationRepository.prototype.recordDelivery = async function(this: AutomationRepository, db: Db, p: { eventId: string; workflowId: string; outcome: 'run' | 'filtered' | 'failed'; reasonCode: AutomationReason | null; runId: string | null }) {
    return this.workflowRepo.recordDelivery(db, p);
  };
AutomationRepository.prototype.updateDocumentContent = async function(this: AutomationRepository, db: Db, p: { id: string; amount?: string | null; currency?: string | null; summary?: string; payload?: Record<string, unknown> }) {
    return this.lookupRepo.updateDocumentContent(db, p);
  };
AutomationRepository.prototype.listWorkflows = async function(this: AutomationRepository, db: Db, includeArchived = false) {
    return this.workflowRepo.listWorkflows(db, includeArchived);
  };

AutomationRepository.prototype.workflow = async function(this: AutomationRepository, db: Db, id: string) {
    return this.workflowRepo.workflow(db, id);
  };

AutomationRepository.prototype.setWorkflowStatus = async function(this: AutomationRepository, db: Db, id: string, status: WorkflowStatus) {
    return this.workflowRepo.setWorkflowStatus(db, id, status);
  };

AutomationRepository.prototype.setCurrentVersion = async function(this: AutomationRepository, db: Db, id: string, versionId: string) {
    return this.workflowRepo.setCurrentVersion(db, id, versionId);
  };

AutomationRepository.prototype.archiveWorkflow = async function(this: AutomationRepository, db: Db, id: string) {
    return this.workflowRepo.archiveWorkflow(db, id);
  };

AutomationRepository.prototype.versions = async function(this: AutomationRepository, db: Db, workflowId: string) {
    return this.workflowRepo.versions(db, workflowId);
  };

AutomationRepository.prototype.version = async function(this: AutomationRepository, db: Db, id: string) {
    return this.workflowRepo.version(db, id);
  };

AutomationRepository.prototype.hasSignatureOnRevision = async function(this: AutomationRepository, db: Db, documentId: string, revision: number) {
    return this.lookupRepo.hasSignatureOnRevision(db, documentId, revision);
  };

AutomationRepository.prototype.latestVersion = async function(this: AutomationRepository, db: Db, workflowId: string) {
    return this.workflowRepo.latestVersion(db, workflowId);
  };

AutomationRepository.prototype.insertVersion = async function(this: AutomationRepository, db: Db, p: { workflowId: string; definition: AutomationDefinition; createdBy: string }) {
    return this.workflowRepo.insertVersion(db, p);
  };

AutomationRepository.prototype.updateDraftVersion = async function(this: AutomationRepository, db: Db, id: string, definition: AutomationDefinition) {
    return this.workflowRepo.updateDraftVersion(db, id, definition);
  };

AutomationRepository.prototype.publishVersion = async function(this: AutomationRepository, db: Db, p: { workflowId: string; versionId: string; publishedBy: string }) {
    return this.workflowRepo.publishVersion(db, p);
  };

AutomationRepository.prototype.replaceTriggerIndex = async function(this: AutomationRepository, db: Db, p: { workflowId: string; versionId: string; types: readonly string[] }) {
    return this.workflowRepo.replaceTriggerIndex(db, p);
  };

AutomationRepository.prototype.clearTriggerIndex = async function(this: AutomationRepository, db: Db, workflowId: string) {
    return this.workflowRepo.clearTriggerIndex(db, workflowId);
  };

AutomationRepository.prototype.subscribers = async function(this: AutomationRepository, db: Db, type: string) {
    return this.workflowRepo.subscribers(db, type);
  };

AutomationRepository.prototype.hasSubscriber = async function(this: AutomationRepository, db: Db, type: string) {
    return this.workflowRepo.hasSubscriber(db, type);
  };

AutomationRepository.prototype.pendingEvents = async function(this: AutomationRepository, db: Db, limit: number) {
    return this.runRepo.pendingEvents(db, limit);
  };

AutomationRepository.prototype.event = async function(this: AutomationRepository, db: Db, id: string) {
    return this.runRepo.event(db, id);
  };

AutomationRepository.prototype.claimEvent = async function(this: AutomationRepository, db: Db, id: string) {
    return this.runRepo.claimEvent(db, id);
  };

AutomationRepository.prototype.closeEvent = async function(this: AutomationRepository, db: Db, id: string, state: 'done' | 'filtered' | 'failed', reasonCode: AutomationReason | null) {
    return this.runRepo.closeEvent(db, id, state, reasonCode);
  };

AutomationRepository.prototype.recentEvents = async function(this: AutomationRepository, db: Db, limit: number) {
    return this.runRepo.recentEvents(db, limit);
  };

AutomationRepository.prototype.run = async function(this: AutomationRepository, db: Db, id: string) {
    return this.runRepo.run(db, id);
  };

AutomationRepository.prototype.setRunDocument = async function(this: AutomationRepository, db: Db, id: string, documentId: string) {
    return this.runRepo.setRunDocument(db, id, documentId);
  };

AutomationRepository.prototype.setRunCursor = async function(this: AutomationRepository, db: Db, id: string, cursor: RunCursor) {
    return this.runRepo.setRunCursor(db, id, cursor);
  };

AutomationRepository.prototype.finishRun = async function(this: AutomationRepository, db: Db, id: string, status: RunStatus, reasonCode: AutomationReason | null, error: string | null) {
    return this.runRepo.finishRun(db, id, status, reasonCode, error);
  };

AutomationRepository.prototype.setRunStatus = async function(this: AutomationRepository, db: Db, id: string, status: RunStatus) {
    return this.runRepo.setRunStatus(db, id, status);
  };

AutomationRepository.prototype.requestCancel = async function(this: AutomationRepository, db: Db, id: string, by: string) {
    return this.runRepo.requestCancel(db, id, by);
  };

AutomationRepository.prototype.step = async function(this: AutomationRepository, db: Db, id: string) {
    return this.runRepo.step(db, id);
  };

AutomationRepository.prototype.stepsOfRun = async function(this: AutomationRepository, db: Db, runId: string) {
    return this.runRepo.stepsOfRun(db, runId);
  };

AutomationRepository.prototype.readySteps = async function(this: AutomationRepository, db: Db, limit: number) {
    return this.runRepo.readySteps(db, limit);
  };

AutomationRepository.prototype.claimStep = async function(this: AutomationRepository, db: Db, id: string, leaseSeconds: number) {
    return this.runRepo.claimStep(db, id, leaseSeconds);
  };

AutomationRepository.prototype.waitStep = async function(this: AutomationRepository, db: Db, p: { id: string; until: Date; durationMs: number; output: Record<string, unknown> | null }) {
    return this.runRepo.waitStep(db, p);
  };

AutomationRepository.prototype.skipStep = async function(this: AutomationRepository, db: Db, p: { id: string; reasonCode: AutomationReason; detail: string }) {
    return this.runRepo.skipStep(db, p);
  };

AutomationRepository.prototype.cancelStep = async function(this: AutomationRepository, db: Db, id: string) {
    return this.runRepo.cancelStep(db, id);
  };

AutomationRepository.prototype.reclaimStaleSteps = async function(this: AutomationRepository, db: Db) {
    return this.runRepo.reclaimStaleSteps(db);
  };

AutomationRepository.prototype.claimDueWaits = async function(this: AutomationRepository, db: Db, leaseSeconds: number) {
    return this.runRepo.claimDueWaits(db, leaseSeconds);
  };

AutomationRepository.prototype.replayStep = async function(this: AutomationRepository, db: Db, p: { id: string; by: string }) {
    return this.runRepo.replayStep(db, p);
  };
