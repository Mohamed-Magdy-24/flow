import { createCycleGraphContext } from './createCycleGraphContext';
import { cycleNodeStates, markAnchoredPaths, markUntakenEdges } from './cycleNodeStates';
import type { CycleGraphState } from './CycleGraphState';
import type { CycleGraphEdgeInput } from './CycleGraphEdgeInput';
import type { CycleGraphNodeInput } from './CycleGraphNodeInput';
import type { CycleDecisionInput } from './CycleDecisionInput';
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
