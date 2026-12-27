import type { Db } from '../../db/pool.js';
import type { AutomationDefinition } from '../../../domain/automation-definition.js';
import type { AutomationReason } from '../../../domain/automation-policy.js';
import { AutomationLookupRepository } from '../automation-lookup-repository.js';
import { AutomationRunRepository } from '../automation-run-repository.js';
import { AutomationWorkflowRepository } from '../automation-workflow-repository.js';
import type { AttemptRow, EventRow, RunCursor, RunRow, RunStatus, StepRow, VersionRow, WorkflowRow, WorkflowStatus } from '../automation-rows.js';

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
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
}
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
export interface AutomationRepository {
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
    payload: Record<string, unknown>;
    version: number;
    revision: number;
    approvalFields: string[];
  } | null>;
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
    }): Promise<void>;
  updateWorkflow(db: Db, id: string, p: { nameEn?: string; nameAr?: string; siteId?: string | null; ownerUserId?: string; actingUserId?: string }): Promise<void>;
  deliveriesOfWorkflow(db: Db, workflowId: string, limit: number): Promise<{ eventId: string; type: string; outcome: string; reasonCode: string | null; runId: string | null; at: Date }[]>;
  insertWorkflow(db: Db, p: { nameEn: string; nameAr: string; siteId: string | null; ownerUserId: string; actingUserId: string; createdBy: string }): Promise<WorkflowRow>;
  insertEvent(db: Db, p: { type: string; documentId: string | null; siteId: string | null; actorId: string | null; payload: Record<string, unknown>; dedupeKey: string }): Promise<string | null>;
  insertRun(db: Db, p: { workflowId: string; versionId: string; eventId: string; documentId: string | null; depth: number; parentRunId: string | null }): Promise<string | null>;
  runs(db: Db, filter: { workflowId?: string; status?: string; documentId?: string; limit: number }): Promise<RunRow[]>;
  insertStep(db: Db, p: { runId: string; nodeId: string; nodeKind: string; loopIndex: number; idempotencyKey: string; input: Record<string, unknown> }): Promise<StepRow>;
  succeedStep(db: Db, p: { id: string; output: Record<string, unknown> | null; durationMs: number }): Promise<void>;
  failStep(db: Db, p: { id: string; status: 'failed' | 'dead'; error: string; reasonCode: AutomationReason; nextAttemptAt: Date | null; durationMs: number }): Promise<void>;
  recordDelivery(db: Db, p: { eventId: string; workflowId: string; outcome: 'run' | 'filtered' | 'failed'; reasonCode: AutomationReason | null; runId: string | null }): Promise<boolean>;
  updateDocumentContent(db: Db, p: { id: string; amount?: string | null; currency?: string | null; summary?: string; payload?: Record<string, unknown> }): Promise<void>;
  listWorkflows(db: Db, includeArchived?: boolean): Promise<WorkflowRow[]>;
  workflow(db: Db, id: string): Promise<WorkflowRow | null>;
  setWorkflowStatus(db: Db, id: string, status: WorkflowStatus): Promise<void>;
  setCurrentVersion(db: Db, id: string, versionId: string): Promise<void>;
  archiveWorkflow(db: Db, id: string): Promise<void>;
  versions(db: Db, workflowId: string): Promise<VersionRow[]>;
  version(db: Db, id: string): Promise<VersionRow | null>;
  hasSignatureOnRevision(db: Db, documentId: string, revision: number): Promise<boolean>;
  latestVersion(db: Db, workflowId: string): Promise<VersionRow | null>;
  insertVersion(db: Db, p: { workflowId: string; definition: AutomationDefinition; createdBy: string }): Promise<VersionRow>;
  updateDraftVersion(db: Db, id: string, definition: AutomationDefinition): Promise<void>;
  publishVersion(db: Db, p: { workflowId: string; versionId: string; publishedBy: string }): Promise<void>;
  replaceTriggerIndex(db: Db, p: { workflowId: string; versionId: string; types: readonly string[] }): Promise<void>;
  clearTriggerIndex(db: Db, workflowId: string): Promise<void>;
  subscribers(db: Db, type: string): Promise<{ workflowId: string; versionId: string }[]>;
  hasSubscriber(db: Db, type: string): Promise<boolean>;
  pendingEvents(db: Db, limit: number): Promise<EventRow[]>;
  event(db: Db, id: string): Promise<EventRow | null>;
  claimEvent(db: Db, id: string): Promise<boolean>;
  closeEvent(db: Db, id: string, state: 'done' | 'filtered' | 'failed', reasonCode: AutomationReason | null): Promise<void>;
  recentEvents(db: Db, limit: number): Promise<EventRow[]>;
  run(db: Db, id: string): Promise<RunRow | null>;
  setRunDocument(db: Db, id: string, documentId: string): Promise<void>;
  setRunCursor(db: Db, id: string, cursor: RunCursor): Promise<void>;
  finishRun(db: Db, id: string, status: RunStatus, reasonCode: AutomationReason | null, error: string | null): Promise<void>;
  setRunStatus(db: Db, id: string, status: RunStatus): Promise<void>;
  requestCancel(db: Db, id: string, by: string): Promise<void>;
  step(db: Db, id: string): Promise<StepRow | null>;
  stepsOfRun(db: Db, runId: string): Promise<StepRow[]>;
  readySteps(db: Db, limit: number): Promise<string[]>;
  claimStep(db: Db, id: string, leaseSeconds: number): Promise<StepRow | null>;
  waitStep(db: Db, p: { id: string; until: Date; durationMs: number; output: Record<string, unknown> | null }): Promise<void>;
  skipStep(db: Db, p: { id: string; reasonCode: AutomationReason; detail: string }): Promise<void>;
  cancelStep(db: Db, id: string): Promise<void>;
  reclaimStaleSteps(db: Db): Promise<string[]>;
  claimDueWaits(db: Db, leaseSeconds: number): Promise<{ id: string; runId: string }[]>;
  replayStep(db: Db, p: { id: string; by: string }): Promise<boolean>;
  attemptsOfStep(db: Db, stepId: string): Promise<AttemptRow[]>;
  lockRun(db: Db, id: string): Promise<RunRow | null>;
}

const __proto_AutomationRepository_documentById: AutomationRepository['documentById'] = async function(this: AutomationRepository, db: Db, id: string, lock = false) {
    return this.lookupRepo.documentById(db, id, lock);
  };
try { AutomationRepository.prototype.documentById = __proto_AutomationRepository_documentById; } catch { queueMicrotask(() => { AutomationRepository.prototype.documentById = __proto_AutomationRepository_documentById; }); }
