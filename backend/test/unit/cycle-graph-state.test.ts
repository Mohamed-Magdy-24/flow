import { describe, expect, it } from 'vitest';
import { cycleGraphState, type CycleGraphEdgeInput, type CycleGraphNodeInput } from '../../src/domain/cycle-graph-state.js';

/**
 * Trigger -> admin (condition) --true--> CFO -> GM
 *                              --false-> dept manager -> GM (rejoin)
 * The admin node is where Magdy's example stands: the paper waits there, then the branch
 * it takes lights up and the other side dims.
 */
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

describe('the live cycle graph state', () => {
  it('highlights the node holding the paper and leaves both branches ahead', () => {
    const state = cycleGraphState({ nodes, edges, status: 'IN_REVIEW', currentStep: 1, revision: 1, decisions: [] });
    expect(state.nodeStates).toEqual({ trigger: 'completed', admin: 'current', cfo: 'upcoming', dept: 'upcoming', gm: 'upcoming' });
    expect(state.edgeStates).toEqual(['current', 'upcoming', 'upcoming', 'upcoming', 'upcoming']);
    expect(state.takenBranchByNode).toEqual({});
  });

  it('moves the highlight to the false side and dims the true side once admin decides', () => {
    const state = cycleGraphState({
      nodes, edges, status: 'IN_REVIEW', currentStep: 3, revision: 1,
      decisions: [approved(1, '2026-12-24T10:00:00Z')],
    });
    expect(state.nodeStates.admin).toBe('completed');
    expect(state.nodeStates.dept).toBe('current');
    expect(state.nodeStates.cfo).toBe('not_taken');
    // The rejoin is still ahead: dimming must not swallow a node the taken side reaches.
    expect(state.nodeStates.gm).toBe('upcoming');
    expect(state.takenBranchByNode).toEqual({ admin: 'false' });
    expect(state.edgeStates).toEqual(['taken', 'not_taken', 'current', 'not_taken', 'upcoming']);
  });

  it('shows the completed path and the branch not taken on a finished paper', () => {
    const state = cycleGraphState({
      nodes, edges, status: 'APPROVED', currentStep: null, revision: 1,
      decisions: [approved(1, '2026-12-24T10:00:00Z'), approved(2, '2026-12-24T11:00:00Z'), approved(4, '2026-12-24T12:00:00Z')],
    });
    expect(state.nodeStates).toEqual({ trigger: 'completed', admin: 'completed', cfo: 'completed', dept: 'not_taken', gm: 'completed' });
    expect(state.takenBranchByNode).toEqual({ admin: 'true' });
    expect(state.edgeStates).toEqual(['taken', 'taken', 'not_taken', 'taken', 'not_taken']);
  });

  it('keeps a stage the paper can still loop back to upcoming, not written off', () => {
    const loopEdges: CycleGraphEdgeInput[] = [...edges, { from: 'gm', to: 'cfo', branch: null }];
    const state = cycleGraphState({
      nodes, edges: loopEdges, status: 'IN_REVIEW', currentStep: 3, revision: 1,
      decisions: [approved(1, '2026-12-24T10:00:00Z')],
    });
    expect(state.nodeStates.cfo).toBe('upcoming');
  });

  it('reads only this revision: an approval before a return does not complete a stage', () => {
    const state = cycleGraphState({
      nodes, edges, status: 'IN_REVIEW', currentStep: 1, revision: 2,
      decisions: [{ stepNo: 1, revision: 1, decision: 'approved', decidedAt: '2026-12-23T10:00:00Z' }],
    });
    expect(state.nodeStates.admin).toBe('current');
    expect(state.nodeStates.cfo).toBe('upcoming');
  });

  it('marks the trigger current on a draft and nothing decided', () => {
    const state = cycleGraphState({ nodes, edges, status: 'DRAFT', currentStep: null, revision: 1, decisions: [] });
    expect(state.nodeStates.trigger).toBe('current');
    expect(state.nodeStates.admin).toBe('upcoming');
    expect(state.edgeStates.every((s) => s === 'upcoming')).toBe(true);
  });

  it('walks through an action card on the taken path', () => {
    const withAction: CycleGraphNodeInput[] = [...nodes, { id: 'notify', kind: 'action', stepNo: null }];
    const actionEdges: CycleGraphEdgeInput[] = [
      { from: 'trigger', to: 'admin', branch: null },
      { from: 'admin', to: 'notify', branch: 'true' },
      { from: 'notify', to: 'cfo', branch: null },
      { from: 'admin', to: 'dept', branch: 'false' },
      { from: 'cfo', to: 'gm', branch: null },
      { from: 'dept', to: 'gm', branch: null },
    ];
    const state = cycleGraphState({
      nodes: withAction, edges: actionEdges, status: 'IN_REVIEW', currentStep: 2, revision: 1,
      decisions: [approved(1, '2026-12-24T10:00:00Z')],
    });
    expect(state.nodeStates.notify).toBe('completed');
    expect(state.takenBranchByNode).toEqual({ admin: 'true' });
    expect(state.edgeStates[1]).toBe('taken');
    expect(state.edgeStates[2]).toBe('current');
    expect(state.edgeStates[3]).toBe('not_taken');
  });
});
