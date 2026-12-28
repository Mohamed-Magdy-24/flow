export type CycleNodeState = 'completed' | 'current' | 'upcoming' | 'not_taken' | 'returned';

export type CycleEdgeState = 'taken' | 'current' | 'upcoming' | 'not_taken';

export type CycleBranch = 'true' | 'false';

export interface CycleGraphNodeInput {
  id: string;
  kind: string;
  stepNo: number | null;
}

export interface CycleGraphEdgeInput {
  from: string;
  to: string;
  branch: CycleBranch | null;
}

export interface CycleDecisionInput {
  stepNo: number;
  revision: number;
  decision: string | null;
  decidedAt: string | Date | null;
  /** The side the engine recorded when this stage decided, when it recorded one. */
  branchSide?: CycleBranch | null;
}

export interface CycleGraphState {
  /** Node id -> the state the paper leaves that node in. */
  nodeStates: { [nodeId: string]: CycleNodeState };
  /** Edge states, index-aligned with the edges given. */
  edgeStates: CycleEdgeState[];
  /** Condition node id -> the side this paper actually took, once it has taken one. */
  takenBranchByNode: { [nodeId: string]: CycleBranch };
}
