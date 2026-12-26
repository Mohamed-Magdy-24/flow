import type { CycleEdgeState, CycleGraph, CycleNodeState, DocumentDetail } from '../../../shared/api/types';
import { cycleGraphState } from './part_5';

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
