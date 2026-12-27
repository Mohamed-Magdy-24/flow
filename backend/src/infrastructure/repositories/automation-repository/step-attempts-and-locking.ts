import type { Db } from '../../db/pool.js';

import { AutomationRepository } from './automation-repository.js';

export const __AutomationRepository_attemptsOfStep: AutomationRepository['attemptsOfStep'] = async function(this: AutomationRepository, db: Db, stepId: string) {
    return this.runRepo.attemptsOfStep(db, stepId);
  };

export const __AutomationRepository_lockRun: AutomationRepository['lockRun'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.runRepo.lockRun(db, id);
  };

export type {
  AttemptRow,
  EventRow,
  EventState,
  RunCursor,
  RunRow,
  RunStatus,
  StepRow,
  StepStatus,
  VersionRow,
  VersionStatus,
  WorkflowRow,
  WorkflowStatus,
} from '../automation-rows.js';
