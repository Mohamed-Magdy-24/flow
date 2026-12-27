import type { AutomationHealth, AutomationStats, AutomationTrigger } from "./IntegrationAndRulesTypes";

/** Automation status domains: the one place the wire literals live; compare against these members. */
export const WorkflowStatus = { Draft: 'draft', Live: 'live', Paused: 'paused' } as const;
export type WorkflowStatus = typeof WorkflowStatus[keyof typeof WorkflowStatus];
export const WorkflowVersionStatus = { Draft: 'draft', Published: 'published', Superseded: 'superseded' } as const;
export type WorkflowVersionStatus = typeof WorkflowVersionStatus[keyof typeof WorkflowVersionStatus];
export const AutomationRunStatus = {
  Queued: 'queued', Running: 'running', Waiting: 'waiting',
  Succeeded: 'succeeded', Failed: 'failed', Cancelled: 'cancelled',
} as const;
export type AutomationRunStatus = typeof AutomationRunStatus[keyof typeof AutomationRunStatus];
export const AutomationStepStatus = {
  Pending: 'pending', Running: 'running', Waiting: 'waiting', Succeeded: 'succeeded',
  Failed: 'failed', Dead: 'dead', Skipped: 'skipped', Cancelled: 'cancelled',
} as const;
export type AutomationStepStatus = typeof AutomationStepStatus[keyof typeof AutomationStepStatus];

export interface AutomationWorkflow {
  id: string;
  nameEn: string;
  nameAr: string;
  siteId: string | null;
  ownerUserId: string;
  actingUserId: string;
  status: WorkflowStatus;
  currentVersionId: string | null;
  createdAt: string;
  updatedAt: string;
  version: { id: string; versionNo: number; publishedAt: string | null } | null;
  trigger: AutomationTrigger | null;
  health: AutomationHealth;
  stats: AutomationStats;
}

export interface AutomationDefinitionNode {
  id: string;
  kind: 'trigger' | 'condition' | 'action' | 'wait' | 'loop' | 'end';
  labelEn: string;
  labelAr: string;
  x: number;
  y: number;
  config: {[key: string]: unknown};
}

export interface AutomationDefinitionEdge {
  from: string;
  to: string;
  when: 'true' | 'false' | 'body' | 'done' | null;
}

export interface AutomationDefinition {
  version: number;
  nodes: AutomationDefinitionNode[];
  edges: AutomationDefinitionEdge[];
}

export interface AutomationVersionSummary {
  id: string;
  versionNo: number;
  status: WorkflowVersionStatus;
  createdAt: string;
  publishedAt: string | null;
  publishedBy: string | null;
}

export interface AutomationToken {
  id: string;
  label: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export interface AutomationWorkflowDetail extends Omit<AutomationWorkflow, 'version' | 'trigger'> {
  versions: AutomationVersionSummary[];
  current: { id: string; versionNo: number; definition: AutomationDefinition } | null;
  draft: { id: string; versionNo: number; definition: AutomationDefinition } | null;
  tokens: AutomationToken[];
}

export interface AutomationRun {
  id: string;
  workflowId: string;
  versionId: string;
  eventId: string;
  documentId: string | null;
  status: AutomationRunStatus;
  cursor: { next?: string | null; stack?: { node: string; index: number; count: number }[]; vars?: {[key: string]: unknown} };
  depth: number;
  parentRunId: string | null;
  cancelRequestedAt: string | null;
  cancelledBy: string | null;
  versionNo: number | null;
  documentNumber: string | null;
  paperCount: number;
  error: string | null;
  reasonCode: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
}

export interface AutomationAttempt {
  id: string;
  stepId: string;
  attemptNo: number;
  outcome: 'succeeded' | 'failed' | 'timeout' | 'refused';
  request: unknown;
  responseStatus: number | null;
  responseBody: string | null;
  error: string | null;
  reasonCode: string | null;
  /** What the body left out, by name: a hidden field makes a smaller body, and the record says which. */
  droppedFields: string[];
  startedAt: string;
  finishedAt: string | null;
  durationMs: number | null;
}

export interface AutomationStep {
  id: string;
  runId: string;
  nodeId: string;
  nodeKind: string;
  loopIndex: number;
  seq: number;
  status: AutomationStepStatus;
  attempt: number;
  nextAttemptAt: string | null;
  idempotencyKey: string;
  input: {[key: string]: unknown};
  output: {[key: string]: unknown} | null;
  error: string | null;
  reasonCode: string | null;
  waitUntil: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  durationMs: number | null;
  attempts: AutomationAttempt[];
}

export interface AutomationRunDetail {
  run: AutomationRun;
  workflow: { id: string; nameEn: string; nameAr: string; actingUserId: string; ownerUserId: string } | null;
  version: { id: string; versionNo: number; definition: AutomationDefinition } | null;
  event: { id: string; type: string; documentId: string | null; payload: unknown; occurredAt: string } | null;
  steps: AutomationStep[];
  document: { id: string; number: string | null } | null;
  cancelledByName: string | null;
  actorName: string | null;
}

export interface AutomationOverview {
  workflows: number;
  live: number;
  runs24h: number;
  failed24h: number;
  deadSteps: number;
}

export interface AutomationDelivery {
  eventId: string;
  type: string;
  outcome: 'run' | 'filtered' | 'failed';
  reasonCode: string | null;
  runId: string | null;
  at: string;
}

export interface EtaProfile {
  configured: boolean;
  siteId: string;
  rin?: string;
  name?: string;
  activityCode?: string;
  branchId?: string;
  serialPrefix?: string | null;
  address?: {
    country: string;
    governate: string;
    regionCity: string;
    street: string;
    buildingNumber: string;
    postalCode: string | null;
    floor: string | null;
    room: string | null;
    landmark: string | null;
    additionalInformation: string | null;
  };
  environment?: 'preproduction' | 'production';
  clientId?: string | null;
  hasClientSecret?: boolean;
  verificationUrlTemplate?: string | null;
  updatedAt?: string;
}
