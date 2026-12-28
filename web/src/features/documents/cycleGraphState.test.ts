import { describe, expect, it } from 'vitest';
import { DocumentStatus } from '../../shared/api/types';
import { cycleGraphState, graphForDocument, type CycleGraphEdgeInput, type CycleGraphNodeInput } from './cycleGraphState';
import type { DocumentDetail } from '../../shared/api/types';
/** Trigger -> admin (condition) --true--> CFO -> GM; --false--> dept manager -> GM. */
const nodes: CycleGraphNodeInput[] = [
  { id: 'trigger', kind: 'trigger', stepNo: null },
  { id: 'admin', kind: 'approval', stepNo: 1 },
  { id: 'cfo', kind: 'approval', stepNo: 2 },
  { id: 'dept', kind: 'approval', stepNo: 3 },
  { id: 'gm', kind: 'approval', stepNo: 4 },
];
const edges: CycleGraphEdgeInput[] = [
  { from: 'trigger', to: 'admin', branch: null },
  { from: 'admin', to: 'cfo', branch: 'true' },
  { from: 'admin', to: 'dept', branch: 'false' },
  { from: 'cfo', to: 'gm', branch: null },
  { from: 'dept', to: 'gm', branch: null },
];
const approved = (stepNo: number, at: string) => ({ stepNo, revision: 1, decision: 'approved', decidedAt: at });

describe('the live cycle graph state mapping', () => {
  it('lights the admin node while the paper waits there, both branches ahead', () => {
    const state = cycleGraphState({ nodes, edges, status: DocumentStatus.InReview, currentStep: 1, revision: 1, decisions: [] });
    expect(state.nodeStates).toEqual({ trigger: 'completed', admin: 'current', cfo: 'upcoming', dept: 'upcoming', gm: 'upcoming' });
    expect(state.edgeStates).toEqual(['current', 'upcoming', 'upcoming', 'upcoming', 'upcoming']);
  });

  it('moves the light down the false side and dims the true side after the decision', () => {
    const state = cycleGraphState({ nodes, edges, status: DocumentStatus.InReview, currentStep: 3, revision: 1, decisions: [approved(1, '2026-12-24T10:00:00Z')] });
    expect(state.nodeStates).toMatchObject({ admin: 'completed', dept: 'current', cfo: 'not_taken', gm: 'upcoming' });
    expect(state.takenBranchByNode).toEqual({ admin: 'false' });
    expect(state.edgeStates).toEqual(['taken', 'not_taken', 'current', 'not_taken', 'upcoming']);
  });

  it('shows the walked path and the branch not taken once the paper finishes', () => {
    const state = cycleGraphState({
      nodes, edges, status: DocumentStatus.Approved, currentStep: null, revision: 1,
      decisions: [approved(1, '2026-12-24T10:00:00Z'), approved(2, '2026-12-24T11:00:00Z'), approved(4, '2026-12-24T12:00:00Z')],
    });
    expect(state.nodeStates).toEqual({ trigger: 'completed', admin: 'completed', cfo: 'completed', dept: 'not_taken', gm: 'completed' });
    expect(state.edgeStates).toEqual(['taken', 'taken', 'not_taken', 'taken', 'not_taken']);
  });

  it('synthesises a graph from the stages when the payload carries no canvas', () => {
    const doc = {
      status: DocumentStatus.InReview, currentStep: 2, revision: 1,
      workflowSteps: [
        { stepNo: 1, roleCode: 'dept_manager' },
        { stepNo: 2, roleCode: 'factory_manager' },
        { stepNo: 3, roleCode: 'cfo' },
      ],
      steps: [{ step_no: 1, revision: 1, decision: 'approved', decided_at: '2026-12-24T10:00:00Z', assignee_name: 'Dina', on_behalf_name: null, comment: null }],
    } as unknown as DocumentDetail;
    const graph = graphForDocument(doc);
    expect(graph.nodes.map((n) => n.state)).toEqual(['completed', 'completed', 'current', 'upcoming']);
    expect(graph.edges.map((e) => e.state)).toEqual(['taken', 'current', 'upcoming']);
  });

  it('prefers the server graph with its states when the payload carries one', () => {
    const server = { nodes: [{ id: 'x', kind: 'approval', label: 'cfo', icon: 'check', posX: 0, posY: 0, ownerKind: 'role', ownerName: null, ownerRole: 'cfo', stepNo: 1, condition: null, requiresSignature: false, state: 'current' as const }], edges: [], takenBranchByNode: {} };
    const doc = { status: DocumentStatus.InReview, currentStep: 1, revision: 1, workflowSteps: [], steps: [], cycleGraph: server } as unknown as DocumentDetail;
    expect(graphForDocument(doc)).toBe(server);
  });
});
