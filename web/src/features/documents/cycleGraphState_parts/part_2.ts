import type { CycleEdgeState, CycleGraph, CycleNodeState, DocumentDetail } from '../../../shared/api/types';
import { CycleBranch } from './part_0';

export interface CycleGraphEdgeInput {
  from: string;
  to: string;
  branch: CycleBranch | null;
}
