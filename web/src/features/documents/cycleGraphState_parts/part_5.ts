import { createCycleGraphContext } from './part_7';
import { cycleNodeStates, markAnchoredPaths, markUntakenEdges } from './part_8';
import type { CycleGraphState } from './part_4';
import type { CycleGraphEdgeInput } from './part_2';
import type { CycleGraphNodeInput } from './part_1';
import type { CycleDecisionInput } from './part_3';

export function cycleGraphState(input: {
  nodes: readonly CycleGraphNodeInput[];
  edges: readonly CycleGraphEdgeInput[];
  status: string;
  currentStep: number | null;
  revision: number;
  decisions: readonly CycleDecisionInput[];
}): CycleGraphState {
  const context = createCycleGraphContext(input);
  markAnchoredPaths(context);
  const nodeStates = cycleNodeStates(context);
  markUntakenEdges(context, nodeStates);
  return { nodeStates, edgeStates: context.edgeStates, takenBranchByNode: context.takenBranchByNode };
}
