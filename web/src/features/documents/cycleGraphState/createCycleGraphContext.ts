import { DocumentStatus, type CycleEdgeState } from '../../../shared/api/types';
import type { TakenBranchByNode } from './CycleGraphState';
import type { CycleDecisionInput } from './CycleDecisionInput';
import type { CycleGraphEdgeInput } from './CycleGraphEdgeInput';
import type { CycleGraphNodeInput } from './CycleGraphNodeInput';
export interface CycleGraphContext {
  nodes: readonly CycleGraphNodeInput[];
  edges: readonly CycleGraphEdgeInput[];
  revision: number;
  currentStep: number | null;
  finished: boolean;
  inReview: boolean;
  draft: boolean;
  returnedPaper: boolean;
  byId: Map<string, CycleGraphNodeInput>;
  byStep: Map<number, CycleGraphNodeInput>;
  outgoing: Map<string, number[]>;
  latest: Map<number, CycleDecisionInput>;
  visitedSteps: number[];
  visited: Set<number>;
  returnedSteps: Set<number>;
  currentNode: CycleGraphNodeInput | null;
  trigger: CycleGraphNodeInput | null;
  anchors: string[];
  edgeStates: CycleEdgeState[];
  onPath: Set<string>;
  takenBranchByNode: TakenBranchByNode;
}

export function createCycleGraphContext(input: {
  nodes: readonly CycleGraphNodeInput[];
  edges: readonly CycleGraphEdgeInput[];
  status: string;
  currentStep: number | null;
  revision: number;
  decisions: readonly CycleDecisionInput[];
}): CycleGraphContext {
  const { nodes, edges, status, currentStep, revision } = input;
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const byStep = new Map<number, CycleGraphNodeInput>();
  for (const node of nodes) {
    if (node.kind === 'approval' && node.stepNo !== null && !byStep.has(node.stepNo)) byStep.set(node.stepNo, node);
  }
  const outgoing = new Map<string, number[]>();
  edges.forEach((edge, index) => {
    if (byId.has(edge.from) && byId.has(edge.to)) outgoing.set(edge.from, [...(outgoing.get(edge.from) ?? []), index]);
  });
  const latest = new Map<number, CycleDecisionInput>();
  for (const decision of input.decisions) {
    if (decision.revision !== revision || !decision.decision) continue;
    const held = latest.get(decision.stepNo);
    const at = decision.decidedAt ? new Date(decision.decidedAt).getTime() : 0;
    const heldAt = held?.decidedAt ? new Date(held.decidedAt).getTime() : 0;
    if (!held || at >= heldAt) latest.set(decision.stepNo, decision);
  }
  const visitedSteps = [...latest.values()]
    .filter((decision) => decision.decision === 'approved')
    .sort((a, b) => {
      const at = a.decidedAt ? new Date(a.decidedAt).getTime() : 0;
      const bt = b.decidedAt ? new Date(b.decidedAt).getTime() : 0;
      return at - bt || a.stepNo - b.stepNo;
    })
    .map((decision) => decision.stepNo);
  const finished = status === DocumentStatus.Approved || status === DocumentStatus.Paid;
  const inReview = status === DocumentStatus.InReview;
  const draft = status === DocumentStatus.Draft;
  const currentNode = inReview && currentStep !== null ? byStep.get(currentStep) ?? null : null;
  const trigger = nodes.find((node) => node.kind === 'trigger') ?? null;
  const anchors: string[] = [];
  if (trigger && !draft) anchors.push(trigger.id);
  for (const stepNo of visitedSteps) {
    const node = byStep.get(stepNo);
    if (node && !anchors.includes(node.id)) anchors.push(node.id);
  }
  if (currentNode && !anchors.includes(currentNode.id)) anchors.push(currentNode.id);
  return {
    nodes, edges, revision, currentStep, finished, inReview, draft,
    returnedPaper: status === DocumentStatus.Returned || status === DocumentStatus.ReturnedToAdmin, byId, byStep, outgoing, latest, visitedSteps,
    visited: new Set(visitedSteps), returnedSteps: new Set([...latest.values()].filter((item) => item.decision === 'returned').map((item) => item.stepNo)),
    currentNode, trigger, anchors, edgeStates: edges.map(() => 'upcoming'), onPath: new Set(anchors), takenBranchByNode: {},
  };
}
