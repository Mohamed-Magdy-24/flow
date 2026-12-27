import type { CycleNodeState } from '../../../shared/api/types';
import type { NodeStateById } from './CycleGraphState';
import type { CycleGraphContext } from './createCycleGraphContext';
function reachableFrom(context: CycleGraphContext, start: string): Set<string> {
  const seen = new Set<string>([start]);
  const queue = [start];
  while (queue.length > 0) {
    const id = queue.shift()!;
    for (const index of context.outgoing.get(id) ?? []) {
      const to = context.edges[index]!.to;
      if (!seen.has(to)) {
        seen.add(to);
        queue.push(to);
      }
    }
  }
  return seen;
}

function pathBetween(context: CycleGraphContext, fromId: string, toId: string): number[] | null {
  if (fromId === toId) return [];
  const parent = new Map<string, { via: number; from: string }>();
  const seen = new Set<string>([fromId]);
  const queue = [fromId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    for (const index of context.outgoing.get(id) ?? []) {
      const to = context.edges[index]!.to;
      if (seen.has(to)) continue;
      const target = context.byId.get(to)!;
      if (to !== toId && (target.kind === 'approval' || target.kind === 'trigger')) continue;
      seen.add(to);
      parent.set(to, { via: index, from: id });
      if (to === toId) {
        const path: number[] = [];
        let cursor = toId;
        while (cursor !== fromId) {
          const step = parent.get(cursor)!;
          path.unshift(step.via);
          cursor = step.from;
        }
        return path;
      }
      queue.push(to);
    }
  }
  return null;
}

function markPath(context: CycleGraphContext, path: number[], intoCurrent: boolean): void {
  path.forEach((index, position) => {
    const edge = context.edges[index]!;
    context.onPath.add(edge.from);
    context.onPath.add(edge.to);
    context.edgeStates[index] = intoCurrent && position === path.length - 1 ? 'current' : 'taken';
    if (edge.branch && position === 0) context.takenBranchByNode[edge.from] = edge.branch;
  });
}

function markFinishedBranch(context: CycleGraphContext): void {
  if (!context.finished || context.anchors.length === 0) return;
  const last = context.byId.get(context.anchors[context.anchors.length - 1]!)!;
  const sides = (context.outgoing.get(last.id) ?? []).filter((index) => context.edges[index]!.branch !== null);
  if (sides.length > 0 && !context.takenBranchByNode[last.id]) {
    const ending = sides.filter((index) => {
      const downstream = reachableFrom(context, context.edges[index]!.to);
      return ![...downstream].some((id) => {
        const node = context.byId.get(id)!;
        return node.kind === 'approval' && node.stepNo !== null && !context.visited.has(node.stepNo);
      });
    });
    if (ending.length === 1) markOnlyEndingSide(context, last.id, ending[0]!);
  } else if (sides.length === 0) {
    for (const index of context.outgoing.get(last.id) ?? []) {
      if (context.byId.get(context.edges[index]!.to)!.kind !== 'approval') {
        context.edgeStates[index] = 'taken';
        context.onPath.add(context.edges[index]!.to);
      }
    }
  }
}

function markOnlyEndingSide(context: CycleGraphContext, nodeId: string, index: number): void {
  context.takenBranchByNode[nodeId] = context.edges[index]!.branch!;
  let cursor = context.edges[index]!.to;
  context.edgeStates[index] = 'taken';
  context.onPath.add(cursor);
  for (;;) {
    const next = (context.outgoing.get(cursor) ?? []).find((edgeIndex) => context.byId.get(context.edges[edgeIndex]!.to)!.kind !== 'approval');
    if (next === undefined || context.edgeStates[next] === 'taken') break;
    context.edgeStates[next] = 'taken';
    cursor = context.edges[next]!.to;
    if (context.onPath.has(cursor)) break;
    context.onPath.add(cursor);
  }
}

export function markAnchoredPaths(context: CycleGraphContext): void {
  for (let index = 0; index + 1 < context.anchors.length; index += 1) {
    const path = pathBetween(context, context.anchors[index]!, context.anchors[index + 1]!);
    if (path) markPath(context, path, context.currentNode !== null && context.anchors[index + 1] === context.currentNode.id);
  }
  for (const stepNo of context.visitedSteps) {
    const side = context.latest.get(stepNo)?.branchSide;
    const node = context.byStep.get(stepNo);
    if (!side || !node) continue;
    context.takenBranchByNode[node.id] = side;
    const index = (context.outgoing.get(node.id) ?? []).find((edgeIndex) => context.edges[edgeIndex]!.branch === side);
    if (index !== undefined && context.edgeStates[index] === 'upcoming') {
      context.edgeStates[index] = 'taken';
      context.onPath.add(context.edges[index]!.to);
    }
  }
  markFinishedBranch(context);
}

export function cycleNodeStates(context: CycleGraphContext): NodeStateById {
  const aheadOfCurrent = context.currentNode ? reachableFrom(context, context.currentNode.id) : null;
  const nodeStates: NodeStateById = {};
  for (const node of context.nodes) {
    if (node.kind === 'trigger') nodeStates[node.id] = context.draft ? 'current' : 'completed';
    else if (node.kind === 'approval' && node.stepNo !== null) nodeStates[node.id] = approvalNodeState(context, node.id, node.stepNo, aheadOfCurrent);
    else nodeStates[node.id] = actionNodeState(context, node.id, aheadOfCurrent);
  }
  return nodeStates;
}

function approvalNodeState(context: CycleGraphContext, id: string, stepNo: number, ahead: Set<string> | null): CycleNodeState {
  if (context.currentNode?.id === id) return 'current';
  if (context.visited.has(stepNo)) return 'completed';
  if (context.returnedPaper && context.returnedSteps.has(stepNo)) return 'returned';
  if (context.finished || (context.inReview && ahead && !ahead.has(id))) return 'not_taken';
  return 'upcoming';
}

function actionNodeState(context: CycleGraphContext, id: string, ahead: Set<string> | null): CycleNodeState {
  if (context.onPath.has(id) && !context.draft) return 'completed';
  if (context.finished || (context.inReview && ahead && !ahead.has(id))) return 'not_taken';
  return 'upcoming';
}

export function markUntakenEdges(context: CycleGraphContext, nodeStates: NodeStateById): void {
  context.edges.forEach((edge, index) => {
    if (context.edgeStates[index] === 'taken' || context.edgeStates[index] === 'current') return;
    const taken = context.takenBranchByNode[edge.from];
    if (edge.branch && taken && edge.branch !== taken) context.edgeStates[index] = 'not_taken';
    else if (nodeStates[edge.to] === 'not_taken' || nodeStates[edge.from] === 'not_taken') context.edgeStates[index] = 'not_taken';
  });
}
