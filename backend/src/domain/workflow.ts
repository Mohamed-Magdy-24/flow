import type { RoleCode } from './roles.js';
import type { StagePermissions } from './stage-permissions.js';
import { ROLE } from './roles.js';

export type Resolver = 'creator_department_manager' | 'creator_factory_manager' | 'fixed_role';
/** A subflow stage is held by nobody: the paper waits there on a linked paper of another type. */
export type ActionKind = 'approve' | 'receive_and_approve' | 'subflow';
export type TerminalState = 'APPROVED' | 'AT_PURCHASING';
/** Where a return taken at this stage sends the paper. Chosen per stage by whoever defines the cycle. */
export type ReturnTarget = 'creator' | 'accounts_admin';

export const RETURN_TARGETS: readonly ReturnTarget[] = ['creator', 'accounts_admin'];

export interface WorkflowStep {
  /** The stage's own row. A rule about this stage names it, so a step without it cannot be decided by rules. */
  readonly id?: string | null;
  readonly stepNo: number;
  /** The role that holds the stage, or null when the stage is given to one named employee. */
  readonly roleCode: RoleCode | null;
  /** The one employee who holds this stage, when the cycle names a person instead of a role. */
  readonly assigneeUserId?: string | null;
  readonly resolver: Resolver;
  readonly actionKind: ActionKind;
  readonly returnTo: ReturnTarget;
  readonly requiresSignature: boolean;
  /** Distinct approvers this stage needs before the paper moves (#15); absent means 1. */
  readonly approvalQuorum?: number;
  /** Who beyond the holder may view/edit while the paper stands here (#41); absent means nobody extra. */
  readonly stagePermissions?: StagePermissions;
}

export interface WorkflowDefinition {
  readonly code: string;
  readonly name: string;
  readonly terminalState: TerminalState;
  readonly steps: readonly WorkflowStep[];
}

interface StepInput {
  stepNo: number;
  roleCode: RoleCode;
  resolver: Resolver;
  actionKind?: ActionKind;
  returnTo?: ReturnTarget;
  requiresSignature?: boolean;
  approvalQuorum?: number;
}

const step = ({ stepNo, roleCode, resolver, actionKind = 'approve', returnTo = 'creator', requiresSignature = false, approvalQuorum = 1 }: StepInput): WorkflowStep => ({
  stepNo,
  roleCode,
  resolver,
  actionKind,
  returnTo,
  requiresSignature,
  approvalQuorum,
});

/** Default workflows from spec section 4.2. Seeded into the database; the engine only reads definitions passed to it. */
export const FULL_9: WorkflowDefinition = {
  code: 'FULL_9',
  name: 'Full nine-stage approval',
  terminalState: 'APPROVED',
  steps: [
    step({ stepNo: 1, roleCode: ROLE.DEPT_MANAGER, resolver: 'creator_department_manager' }),
    step({ stepNo: 2, roleCode: ROLE.FACTORY_MANAGER, resolver: 'creator_factory_manager' }),
    step({ stepNo: 3, roleCode: ROLE.ACCOUNTS_ADMIN, resolver: 'fixed_role', actionKind: 'receive_and_approve' }),
    step({ stepNo: 4, roleCode: ROLE.ACCOUNTANT, resolver: 'fixed_role', returnTo: 'accounts_admin' }),
    step({ stepNo: 5, roleCode: ROLE.ACCOUNTS_SUPERVISOR, resolver: 'fixed_role', returnTo: 'accounts_admin' }),
    step({ stepNo: 6, roleCode: ROLE.ACCOUNTS_MANAGER, resolver: 'fixed_role', returnTo: 'accounts_admin' }),
    step({ stepNo: 7, roleCode: ROLE.TREASURY_MANAGER, resolver: 'fixed_role', returnTo: 'accounts_admin' }),
    step({ stepNo: 8, roleCode: ROLE.CFO, resolver: 'fixed_role', returnTo: 'accounts_admin' }),
    step({ stepNo: 9, roleCode: ROLE.GM, resolver: 'fixed_role', returnTo: 'accounts_admin' }),
  ],
};

export const PR_2: WorkflowDefinition = {
  code: 'PR_2',
  name: 'Purchase requisition, two stages then purchasing',
  terminalState: 'AT_PURCHASING',
  steps: [
    step({ stepNo: 1, roleCode: ROLE.DEPT_MANAGER, resolver: 'creator_department_manager' }),
    step({ stepNo: 2, roleCode: ROLE.FACTORY_MANAGER, resolver: 'creator_factory_manager' }),
  ],
};

export const DEFAULT_WORKFLOWS: readonly WorkflowDefinition[] = [FULL_9, PR_2];
