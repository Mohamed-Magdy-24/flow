import type { CycleEdgeState, CycleGraph, CycleNodeState, DocumentDetail } from '../../../shared/api/types';

export interface CycleGraphNodeInput {
  id: string;
  kind: string;
  stepNo: number | null;
}
