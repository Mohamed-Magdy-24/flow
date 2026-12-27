import type { Db } from '../../db/pool.js';

import { AutomationRepository } from './part_0.js';

const __proto_AutomationRepository_attemptsOfStep: AutomationRepository['attemptsOfStep'] = async function(this: AutomationRepository, db: Db, stepId: string) {
    return this.runRepo.attemptsOfStep(db, stepId);
  };
try { AutomationRepository.prototype.attemptsOfStep = __proto_AutomationRepository_attemptsOfStep; } catch { queueMicrotask(() => { AutomationRepository.prototype.attemptsOfStep = __proto_AutomationRepository_attemptsOfStep; }); }

const __proto_AutomationRepository_lockRun: AutomationRepository['lockRun'] = async function(this: AutomationRepository, db: Db, id: string) {
    return this.runRepo.lockRun(db, id);
  };
try { AutomationRepository.prototype.lockRun = __proto_AutomationRepository_lockRun; } catch { queueMicrotask(() => { AutomationRepository.prototype.lockRun = __proto_AutomationRepository_lockRun; }); }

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
