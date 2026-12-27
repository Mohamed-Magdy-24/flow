
import { CycleBranch } from './CycleBranch';
export interface CycleDecisionInput {
  stepNo: number;
  revision: number;
  decision: string | null;
  decidedAt: string | Date | null;
  /** The side the engine recorded when this stage decided, when it recorded one. */
  branchSide?: CycleBranch | null;
}
