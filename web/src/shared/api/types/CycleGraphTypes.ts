/** The document cycle graph as the detail screen draws it: nodes, edges, and where the paper stands. */

export type CycleNodeState = 'completed' | 'current' | 'upcoming' | 'not_taken' | 'returned';

export type CycleEdgeState = 'taken' | 'current' | 'upcoming' | 'not_taken';


export interface CycleGraphNode {
  id: string;
  kind: string;
  label: string;
  icon: string;
  posX: number;
  posY: number;
  ownerKind: string;
  ownerName: string | null;
  ownerRole: string | null;
  stepNo: number | null;
  condition: { field: string; op: string } | null;
  requiresSignature: boolean;
  state: CycleNodeState;
}

export interface CycleGraphEdge {
  from: string;
  to: string;
  branch: 'true' | 'false' | null;
  state: CycleEdgeState;
}

export interface CycleGraph {
  nodes: CycleGraphNode[];
  edges: CycleGraphEdge[];
  takenBranchByNode: { [nodeId: string]: 'true' | 'false' };
}
