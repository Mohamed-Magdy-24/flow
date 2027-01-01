import type { AutomationRepository } from '../infrastructure/repositories/automation-repository.js';

/**
 * The automation store, narrowed per consumer: each side of the engine depends only on the
 * methods it actually calls, so a change to the rest of the repository cannot reach it. The
 * composition root passes the one AutomationRepository, which satisfies all three.
 */

/** What the execution engine calls: claiming and recording runs and steps, and the paper data a step acts on. */
export type AutomationEngineStore = Pick<
  AutomationRepository,
  | 'accountsWithRole'
  | 'attemptsOfStep'
  | 'cancelOpenSteps'
  | 'cancelStep'
  | 'claimDueWaits'
  | 'holdStep'
  | 'claimEvent'
  | 'claimStep'
  | 'closeEvent'
  | 'currentStepHolder'
  | 'documentById'
  | 'documentOfStep'
  | 'documentTypeByCode'
  | 'documentTypeById'
  | 'event'
  | 'failStep'
  | 'finishRun'
  | 'firstAccountWithRole'
  | 'hasSignatureOnRevision'
  | 'insertRun'
  | 'insertStep'
  | 'lockRun'
  | 'pendingEvents'
  | 'readySteps'
  | 'reclaimStaleSteps'
  | 'recordAttempt'
  | 'recordDelivery'
  | 'reopenRun'
  | 'replayStep'
  | 'requestCancel'
  | 'run'
  | 'setRunCursor'
  | 'setRunDocument'
  | 'setRunStatus'
  | 'step'
  | 'stepsOfRun'
  | 'subscribers'
  | 'succeedStep'
  | 'updateDocumentContent'
  | 'userName'
  | 'version'
  | 'waitStep'
  | 'workflow'
>;

/** What configuring workflows calls: definitions, versions, tokens, and the catalogue a definition may name. */
export type AutomationConfigStore = Pick<
  AutomationRepository,
  | 'accountExists'
  | 'allTypeCodes'
  | 'archiveWorkflow'
  | 'clearTriggerIndex'
  | 'deliveriesOfWorkflow'
  | 'grantedTypeCodes'
  | 'insertEvent'
  | 'insertToken'
  | 'insertVersion'
  | 'insertWorkflow'
  | 'latestVersion'
  | 'listWorkflows'
  | 'overview'
  | 'publishVersion'
  | 'replaceTriggerIndex'
  | 'revokeToken'
  | 'roleCodes'
  | 'runs'
  | 'setWorkflowStatus'
  | 'statusCodes'
  | 'tokenWorkflow'
  | 'tokens'
  | 'touchToken'
  | 'typeIdByCode'
  | 'updateDraftVersion'
  | 'updateWorkflow'
  | 'version'
  | 'versions'
  | 'workflow'
  | 'workflowStats'
>;

/** What writing an event calls: who listens, and recording the event itself. */
export type AutomationEventStore = Pick<
  AutomationRepository,
  | 'hasSubscriber'
  | 'insertEvent'
  | 'subscribers'
  | 'version'
>;
