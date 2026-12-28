import { DocumentStatus } from '../document-state.js';
import type { CycleGraphNodeInput, CycleGraphEdgeInput, CycleDecisionInput, CycleEdgeState, CycleBranch } from './graph-types.js';

export function traverseCycleGraph(input: {
  nodes: readonly CycleGraphNodeInput[];
  edges: readonly CycleGraphEdgeInput[];
  status: string;
  currentStep: number | null;
  revision: number;
  decisions: readonly CycleDecisionInput[];
}) {
const { nodes, edges, status, currentStep, revision } = input;
const byId = new Map(nodes.map((n) => [n.id, n]));
const byStep = new Map<number, CycleGraphNodeInput>();
for (const node of nodes) {
    if (node.kind === 'approval' && node.stepNo !== null && !byStep.has(node.stepNo)) byStep.set(node.stepNo, node);
  }
const outgoing = new Map<string, number[]>();
edges.forEach((edge, index) => {
    if (!byId.has(edge.from) || !byId.has(edge.to)) return;
    outgoing.set(edge.from, [...(outgoing.get(edge.from) ?? []), index]);
  });
const finished = status === DocumentStatus.Approved || status === DocumentStatus.Paid;
const inReview = status === DocumentStatus.InReview;
const draft = status === DocumentStatus.Draft;
const returnedPaper = status.startsWith('RETURNED');
const latest = new Map<number, CycleDecisionInput>();
for (const decision of input.decisions) {
    if (decision.revision !== revision || !decision.decision) continue;
    const held = latest.get(decision.stepNo);
    const at = decision.decidedAt ? new Date(decision.decidedAt).getTime() : 0;
    const heldAt = held?.decidedAt ? new Date(held.decidedAt).getTime() : 0;
    if (!held || at >= heldAt) latest.set(decision.stepNo, decision);
  }
const visitedSteps = [...latest.values()]
    .filter((d) => d.decision === 'approved')
    .sort((a, b) => {
      const at = a.decidedAt ? new Date(a.decidedAt).getTime() : 0;
      const bt = b.decidedAt ? new Date(b.decidedAt).getTime() : 0;
      return at - bt || a.stepNo - b.stepNo;
    })
    .map((d) => d.stepNo);
const visited = new Set(visitedSteps);
const returnedSteps = new Set([...latest.values()].filter((d) => d.decision === 'returned').map((d) => d.stepNo));
const currentNode = inReview && currentStep !== null ? byStep.get(currentStep) ?? null : null;
const reachableFrom = (start: string): Set<string> => {
    const seen = new Set<string>([start]);
    const queue = [start];
    while (queue.length > 0) {
      const id = queue.shift()!;
      for (const index of outgoing.get(id) ?? []) {
        const to = edges[index]!.to;
        if (!seen.has(to)) {
          seen.add(to);
          queue.push(to);
        }
      }
    }
    return seen;
  };
const pathBetween = (fromId: string, toId: string): number[] | null => {
    if (fromId === toId) return [];
    const parent = new Map<string, { via: number; from: string }>();
    const seen = new Set<string>([fromId]);
    const queue = [fromId];
    while (queue.length > 0) {
      const id = queue.shift()!;
      for (const index of outgoing.get(id) ?? []) {
        const to = edges[index]!.to;
        if (seen.has(to)) continue;
        const target = byId.get(to)!;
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
  };
const trigger = nodes.find((n) => n.kind === 'trigger') ?? null;
const anchors: string[] = [];
if (trigger && !draft) anchors.push(trigger.id);
for (const stepNo of visitedSteps) {
    const node = byStep.get(stepNo);
    if (node && !anchors.includes(node.id)) anchors.push(node.id);
  }
if (currentNode && !anchors.includes(currentNode.id)) anchors.push(currentNode.id);
const edgeStates: CycleEdgeState[] = edges.map(() => 'upcoming');
const onPath = new Set<string>(anchors);
const takenBranchByNode: { [nodeId: string]: CycleBranch } = {};
const markPath = (path: number[], intoCurrent: boolean) => {
    path.forEach((index, position) => {
      const edge = edges[index]!;
      onPath.add(edge.from);
      onPath.add(edge.to);
      edgeStates[index] = intoCurrent && position === path.length - 1 ? 'current' : 'taken';
      if (edge.branch && position === 0) takenBranchByNode[edge.from] = edge.branch;
    });
  };
for (let i = 0; i + 1 < anchors.length; i++) {
    const path = pathBetween(anchors[i]!, anchors[i + 1]!);
    if (path) markPath(path, currentNode !== null && anchors[i + 1] === currentNode.id);
  }
for (const stepNo of visitedSteps) {
    const side = latest.get(stepNo)?.branchSide;
    const node = byStep.get(stepNo);
    if (!side || !node) continue;
    takenBranchByNode[node.id] = side;
    const index = (outgoing.get(node.id) ?? []).find((i) => edges[i]!.branch === side);
    if (index !== undefined && edgeStates[index] === 'upcoming') {
      edgeStates[index] = 'taken';
      onPath.add(edges[index]!.to);
    }
  }
if (finished && anchors.length > 0) {
    const last = byId.get(anchors[anchors.length - 1]!)!;
    const sides = (outgoing.get(last.id) ?? []).filter((index) => edges[index]!.branch !== null);
    if (sides.length > 0 && !takenBranchByNode[last.id]) {
      const ending = sides.filter((index) => {
        const downstream = reachableFrom(edges[index]!.to);
        return ![...downstream].some((id) => {
          const node = byId.get(id)!;
          return node.kind === 'approval' && node.stepNo !== null && !visited.has(node.stepNo);
        });
      });
      if (ending.length === 1) {
        const index = ending[0]!;
        takenBranchByNode[last.id] = edges[index]!.branch!;
        // Walk the ending side through its action cards so they read completed, not dimmed.
        let cursor = edges[index]!.to;
        edgeStates[index] = 'taken';
        onPath.add(cursor);
        for (;;) {
          const next = (outgoing.get(cursor) ?? []).find((i) => byId.get(edges[i]!.to)!.kind !== 'approval');
          if (next === undefined || edgeStates[next] === 'taken') break;
          edgeStates[next] = 'taken';
          cursor = edges[next]!.to;
          if (onPath.has(cursor)) break;
          onPath.add(cursor);
        }
      }
    } else if (sides.length === 0) {
      // No branch at the end: the single wire out of the last stage, if any, was walked.
      for (const index of outgoing.get(last.id) ?? []) {
        if (byId.get(edges[index]!.to)!.kind !== 'approval') {
          edgeStates[index] = 'taken';
          onPath.add(edges[index]!.to);
        }
      }
    }
  }
return { nodes, edges, status, currentStep, revision, byId, byStep, outgoing, finished, inReview, draft, returnedPaper, latest, visitedSteps, visited, returnedSteps, currentNode, reachableFrom, pathBetween, trigger, anchors, edgeStates, onPath, takenBranchByNode, markPath };
}
