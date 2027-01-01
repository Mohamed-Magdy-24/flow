import type { Db } from '../../db/pool.js';
import type { AutomationRepository } from './automation-repository.js';

export const __AutomationRepository_holdStep: AutomationRepository['holdStep'] = async function(this: AutomationRepository, db: Db, p: { id: string; nextLookAt: Date; output: {[key: string]: unknown} | null }) {
    return this.runRepo.holdStep(db, p);
  };
