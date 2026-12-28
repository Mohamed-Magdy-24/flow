import type { CycleGraphNodeInput, CycleGraphEdgeInput, CycleDecisionInput, CycleNodeState, CycleGraphState } from './graph-types.js';
import { traverseCycleGraph } from './graph-traversal.js';

export function deriveNodeAndEdgeStates(input: {
  nodes: readonly CycleGraphNodeInput[];
  edges: readonly CycleGraphEdgeInput[];
  status: string;
  currentStep: number | null;
  revision: number;
  decisions: readonly CycleDecisionInput[];
}, __prev: Awaited<ReturnType<typeof traverseCycleGraph>>) {
const { nodes, edges, finished, inReview, draft, returnedPaper, visited, returnedSteps, currentNode, reachableFrom, edgeStates, onPath, takenBranchByNode } = __prev;
const aheadOfCurrent = currentNode ? reachableFrom(currentNode.id) : null;
const nodeStates: { [nodeId: string]: CycleNodeState } = {};
for (const node of nodes) {
    if (node.kind === 'trigger') {
      nodeStates[node.id] = draft ? 'current' : 'completed';
      continue;
    }
    if (node.kind === 'approval' && node.stepNo !== null) {
      if (currentNode && node.id === currentNode.id) nodeStates[node.id] = 'current';
      else if (visited.has(node.stepNo)) nodeStates[node.id] = 'completed';
      else if (returnedPaper && returnedSteps.has(node.stepNo)) nodeStates[node.id] = 'returned';
      else if (finished) nodeStates[node.id] = 'not_taken';
      else if (inReview && aheadOfCurrent && !aheadOfCurrent.has(node.id)) nodeStates[node.id] = 'not_taken';
      else nodeStates[node.id] = 'upcoming';
      continue;
    }
    // Action and any other card: completed when the run walked through it, dimmed when a
    // branch already passed it, ahead otherwise.
    if (onPath.has(node.id) && !draft) nodeStates[node.id] = 'completed';
    else if (finished) nodeStates[node.id] = 'not_taken';
    else if (inReview && aheadOfCurrent && !aheadOfCurrent.has(node.id)) nodeStates[node.id] = 'not_taken';
    else nodeStates[node.id] = 'upcoming';
  }
edges.forEach((edge, index) => {
    if (edgeStates[index] === 'taken' || edgeStates[index] === 'current') return;
    const taken = takenBranchByNode[edge.from];
    if (edge.branch && taken && edge.branch !== taken) edgeStates[index] = 'not_taken';
    else if (nodeStates[edge.to] === 'not_taken' || nodeStates[edge.from] === 'not_taken') edgeStates[index] = 'not_taken';
  });
return { nodeStates, edgeStates, takenBranchByNode };
}

export function cycleGraphState(input: {
  nodes: readonly CycleGraphNodeInput[];
  edges: readonly CycleGraphEdgeInput[];
  status: string;
  currentStep: number | null;
  revision: number;
  decisions: readonly CycleDecisionInput[];
}): CycleGraphState {
const __s1 = traverseCycleGraph(input);
return deriveNodeAndEdgeStates(input, __s1);
}
