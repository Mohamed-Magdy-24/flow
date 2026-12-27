import type { CycleEdgeState, CycleNodeState } from '../../../shared/api/types';
import type { CycleBranch } from './CycleBranch';

/** Node id -> the state the paper leaves that node in. */
export type NodeStateById = { [nodeId: string]: CycleNodeState };
/** Condition node id -> the side this paper actually took, once it has taken one. */
export type TakenBranchByNode = { [nodeId: string]: CycleBranch };

export interface CycleGraphState {
  nodeStates: NodeStateById;
  /** Edge states, index-aligned with the edges given. */
  edgeStates: CycleEdgeState[];
  takenBranchByNode: TakenBranchByNode;
}
