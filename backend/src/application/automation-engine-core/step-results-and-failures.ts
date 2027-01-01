import { AppError } from '../../shared/errors.js';
import { type AutomationReason } from '../../domain/automation-policy.js';
import { triggerConfigSchema, type DefinitionNode, type TriggerConfig } from '../../domain/automation-definition.js';
import type { VersionRow } from '../../infrastructure/repositories/automation-repository.js';

export type NodeResult =
  | {
      kind: 'continue';
      output: {[key: string]: unknown};
      branch?: boolean;
      vars?: {[key: string]: unknown};
      /** Keys a message left out of itself, so the record says which even when nothing left the building. */
      dropped?: readonly string[];
    }
  | { kind: 'wait'; until: Date; output: {[key: string]: unknown}; condition?: boolean };

export class StepFailure extends Error {
  constructor(
    readonly reasonCode: AutomationReason,
    readonly retryable: boolean,
    message: string,
  ) {
    super(message);
  }
}

export function triggerOfVersion(version: VersionRow): { node: DefinitionNode; config: TriggerConfig } | null {
  const node = version.definition.nodes.find((n) => n.kind === 'trigger');
  if (!node) return null;
  const parsed = triggerConfigSchema.safeParse(node.config);
  return parsed.success ? { node, config: parsed.data } : null;
}

export function recordsOwnAttempt(node: DefinitionNode): boolean {
  return node.kind === 'action' && actionNameOf(node) === 'webhook';
}

export function actionNameOf(node: DefinitionNode): string {
  const action = (node.config as { action?: unknown }).action;
  return typeof action === 'string' ? action : 'unknown';
}

export function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

export function refusal(err: unknown, reasonCode: AutomationReason): StepFailure {
  if (err instanceof AppError) {
    if (err.code === 'forbidden' || err.code === 'unauthorized') return new StepFailure('acting_account_not_allowed', false, err.message);
    if (err.code === 'not_found') return new StepFailure('paper_not_found', false, err.message);
    return new StepFailure(reasonCode, false, err.message);
  }
  if (isTransient(err)) return new StepFailure(reasonCode, true, messageOf(err));
  return new StepFailure(reasonCode, false, messageOf(err));
}

export function isTransient(err: unknown): boolean {
  const code = typeof err === 'object' && err !== null ? (err as { code?: string }).code : undefined;
  return code === '40001' || code === '40P01' || code === '08006' || code === '08003' || code === '57P01' || code === '53300';
}
