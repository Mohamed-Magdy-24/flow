import type { Db } from '../../db/pool.js';

import { AutomationRepository } from './part_0.js';

AutomationRepository.prototype.attemptsOfStep = async function(this: AutomationRepository, db: Db, stepId: string) {
    return this.runRepo.attemptsOfStep(db, stepId);
  };

AutomationRepository.prototype.lockRun = async function(this: AutomationRepository, db: Db, id: string) {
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
