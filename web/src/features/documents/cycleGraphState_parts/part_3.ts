import type { CycleEdgeState, CycleGraph, CycleNodeState, DocumentDetail } from '../../../shared/api/types';
import { CycleBranch } from './part_0';

export interface CycleDecisionInput {
  stepNo: number;
  revision: number;
  decision: string | null;
  decidedAt: string | Date | null;
  /** The side the engine recorded when this stage decided, when it recorded one. */
  branchSide?: CycleBranch | null;
}
