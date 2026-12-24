/**
 * The paper's place on its cycle canvas, for the live graph.
 *
 * The server sends the graph with states already decided (cycleGraph on the detail, from
 * the same rules the routing engine walks), and that is what renders. This module carries
 * the same state mapping for a payload that predates it: the graph is synthesised from the
 * ordered stages and the states derived from the paper's decisions, so an older response
 * still draws a graph with the current node lit instead of falling back to a list. The
 * mapping itself is a port of backend/src/domain/cycle-graph-state.ts — keep them in step.
 */

import type { CycleEdgeState, CycleGraph, CycleNodeState, DocumentDetail } from '../../shared/api/types';

export type { CycleEdgeState, CycleNodeState };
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
  nodeStates: Record<string, CycleNodeState>;
  /** Edge states, index-aligned with the edges given. */
  edgeStates: CycleEdgeState[];
  /** Condition node id -> the side this paper actually took, once it has taken one. */
  takenBranchByNode: Record<string, CycleBranch>;
}

export function cycleGraphState(input: {
  nodes: readonly CycleGraphNodeInput[];
  edges: readonly CycleGraphEdgeInput[];
  status: string;
  currentStep: number | null;
  revision: number;
  decisions: readonly CycleDecisionInput[];
}): CycleGraphState {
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

  const finished = status === 'APPROVED' || status === 'PAID';
  const inReview = status === 'IN_REVIEW';
  const draft = status === 'DRAFT';
  const returnedPaper = status.startsWith('RETURNED');

  // The latest word on each stage in this revision: a stage approved, then returned on a
  // later pass, stands returned, not completed.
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

  /** Every node reachable from `start` following the drawn wires, `start` included. */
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

  /**
   * The wires between two anchors of the run: from one decided stage to the next thing the
   * paper reached, walking through action cards but never through another approval stage —
   * that stage would itself be an anchor. Null when the canvas draws no such path.
   */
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

  // The anchors of the run in the order the paper reached them: the trigger once the paper
  // was raised, each approved stage, then the stage holding it now.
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
  const takenBranchByNode: Record<string, CycleBranch> = {};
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

  // The engine records the side a condition stage took when it decided. That record is the
  // ground truth the path-walk only infers, so it wins where it exists — it is also the
  // only witness when both sides of a branch end a finished cycle.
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

  // A finished paper whose last decided stage is a condition took the side that ends the
  // cycle: the side whose downstream holds no stage left undecided. Only claimed when
  // exactly one side fits — when both end the cycle the picture cannot say which was taken.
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

  const aheadOfCurrent = currentNode ? reachableFrom(currentNode.id) : null;
  const nodeStates: Record<string, CycleNodeState> = {};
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

/**
 * The graph to draw for this paper: the server's saved canvas with its states when it sent
 * one, otherwise a linear canvas synthesised from the stages with states derived here.
 */
export function graphForDocument(doc: DocumentDetail): CycleGraph {
  if (doc.cycleGraph && doc.cycleGraph.nodes.length > 0) return doc.cycleGraph;
  const stages = [...doc.workflowSteps].sort((a, b) => a.stepNo - b.stepNo);
  const nodes = [
    { id: 'trigger', kind: 'trigger', label: 'canvas.triggerLabel', icon: 'send', posX: 40, posY: 40, ownerKind: 'none', ownerName: null, ownerRole: null, stepNo: null, condition: null, requiresSignature: false },
    ...stages.map((stage, index) => ({
      id: `stage-${stage.stepNo}`,
      kind: 'approval',
      label: stage.roleCode ?? 'canvas.personLabel',
      icon: stage.assigneeUserId ? 'user' : 'check',
      posX: 380 + (index % 3) * 340,
      posY: 40 + Math.floor(index / 3) * 180,
      ownerKind: stage.assigneeUserId ? 'account' : 'role',
      ownerName: stage.assigneeName ?? null,
      ownerRole: stage.roleCode,
      stepNo: stage.stepNo,
      condition: null,
      requiresSignature: stage.requiresSignature === true,
    })),
  ];
  const edges = nodes.slice(0, -1).map((node, i) => ({ from: node.id, to: nodes[i + 1]!.id, branch: null as 'true' | 'false' | null }));
  const state = cycleGraphState({
    nodes,
    edges,
    status: doc.status,
    currentStep: doc.currentStep,
    revision: doc.revision,
    decisions: doc.steps.map((s) => ({
      stepNo: s.step_no,
      revision: s.revision,
      decision: s.decision,
      decidedAt: s.decided_at,
      branchSide: s.branch_side ?? null,
    })),
  });
  return {
    nodes: nodes.map((n) => ({ ...n, state: state.nodeStates[n.id] ?? 'upcoming' })),
    edges: edges.map((e, i) => ({ ...e, state: state.edgeStates[i] ?? 'upcoming' })),
    takenBranchByNode: state.takenBranchByNode,
  };
}
