import type { RoleCode } from './roles.js';
import { ROLE } from './roles.js';

export type Resolver = 'creator_department_manager' | 'creator_factory_manager' | 'fixed_role';
export type ActionKind = 'approve' | 'receive_and_approve';
export type TerminalState = 'APPROVED' | 'AT_PURCHASING';

export interface WorkflowStep {
  readonly stepNo: number;
  readonly roleCode: RoleCode;
  readonly resolver: Resolver;
  readonly actionKind: ActionKind;
}

export interface WorkflowDefinition {
  readonly code: string;
  readonly name: string;
  readonly terminalState: TerminalState;
  readonly steps: readonly WorkflowStep[];
}

const step = (stepNo: number, roleCode: RoleCode, resolver: Resolver, actionKind: ActionKind = 'approve'): WorkflowStep => ({
  stepNo,
  roleCode,
  resolver,
  actionKind,
});

/** Default workflows from spec section 4.2. Seeded into the database; the engine only reads definitions passed to it. */
export const FULL_9: WorkflowDefinition = {
  code: 'FULL_9',
  name: 'Full nine-stage approval',
  terminalState: 'APPROVED',
  steps: [
    step(1, ROLE.DEPT_MANAGER, 'creator_department_manager'),
    step(2, ROLE.FACTORY_MANAGER, 'creator_factory_manager'),
    step(3, ROLE.ACCOUNTS_ADMIN, 'fixed_role', 'receive_and_approve'),
    step(4, ROLE.ACCOUNTANT, 'fixed_role'),
    step(5, ROLE.ACCOUNTS_SUPERVISOR, 'fixed_role'),
    step(6, ROLE.ACCOUNTS_MANAGER, 'fixed_role'),
    step(7, ROLE.TREASURY_MANAGER, 'fixed_role'),
    step(8, ROLE.CFO, 'fixed_role'),
    step(9, ROLE.GM, 'fixed_role'),
  ],
};

export const PR_2: WorkflowDefinition = {
  code: 'PR_2',
  name: 'Purchase requisition, two stages then purchasing',
  terminalState: 'AT_PURCHASING',
  steps: [
    step(1, ROLE.DEPT_MANAGER, 'creator_department_manager'),
    step(2, ROLE.FACTORY_MANAGER, 'creator_factory_manager'),
  ],
};

export const DEFAULT_WORKFLOWS: readonly WorkflowDefinition[] = [FULL_9, PR_2];

/** Stages 1 to 3 return straight to the creator; stages 4 and up go through Accounts Admin (spec 4.4). */
export const DIRECT_RETURN_MAX_STEP = 3;
