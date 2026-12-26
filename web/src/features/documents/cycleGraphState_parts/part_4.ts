import type { CycleEdgeState, CycleGraph, CycleNodeState, DocumentDetail } from '../../../shared/api/types';
import { CycleBranch } from './part_0';

export interface CycleGraphState {
  /** Node id -> the state the paper leaves that node in. */
  nodeStates: Record<string, CycleNodeState>;
  /** Edge states, index-aligned with the edges given. */
  edgeStates: CycleEdgeState[];
  /** Condition node id -> the side this paper actually took, once it has taken one. */
  takenBranchByNode: Record<string, CycleBranch>;
}
