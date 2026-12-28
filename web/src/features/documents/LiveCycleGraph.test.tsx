import { fireEvent, render, screen } from '@testing-library/react';
import { DocumentStatus } from '../../shared/api/types';
import { describe, expect, it } from 'vitest';
import { LiveCycleGraph } from './LiveCycleGraph';
import type { CycleGraph, DocumentDetail } from '../../shared/api/types';
/** Admin decides a branch: true to the CFO, false to the dept manager, both rejoin at the GM. */
const graph = (adminState: string, cfoState: string, deptState: string): CycleGraph =>
  ({
    nodes: [
      { id: 'trigger', kind: 'trigger', label: 'canvas.triggerLabel', icon: 'send', posX: 40, posY: 160, ownerKind: 'none', ownerName: null, ownerRole: null, stepNo: null, condition: null, requiresSignature: false, state: 'completed' },
      { id: 'admin', kind: 'approval', label: 'administrator', icon: 'check', posX: 380, posY: 160, ownerKind: 'role', ownerName: null, ownerRole: 'administrator', stepNo: 1, condition: { field: 'amount', op: 'gt' }, requiresSignature: true, state: adminState },
      { id: 'cfo', kind: 'approval', label: 'cfo', icon: 'check', posX: 720, posY: 40, ownerKind: 'role', ownerName: null, ownerRole: 'cfo', stepNo: 2, condition: null, requiresSignature: false, state: cfoState },
      { id: 'dept', kind: 'approval', label: 'dept_manager', icon: 'check', posX: 720, posY: 300, ownerKind: 'role', ownerName: null, ownerRole: 'dept_manager', stepNo: 3, condition: null, requiresSignature: false, state: deptState },
      { id: 'gm', kind: 'approval', label: 'gm', icon: 'check', posX: 1060, posY: 160, ownerKind: 'role', ownerName: null, ownerRole: 'gm', stepNo: 4, condition: null, requiresSignature: false, state: 'upcoming' },
    ],
    edges: [
      { from: 'trigger', to: 'admin', branch: null, state: adminState === 'current' ? 'current' : 'taken' },
      { from: 'admin', to: 'cfo', branch: 'true', state: cfoState === 'current' ? 'current' : cfoState === 'not_taken' ? 'not_taken' : 'upcoming' },
      { from: 'admin', to: 'dept', branch: 'false', state: deptState === 'current' ? 'current' : deptState === 'not_taken' ? 'not_taken' : 'upcoming' },
      { from: 'cfo', to: 'gm', branch: null, state: cfoState === 'not_taken' ? 'not_taken' : 'upcoming' },
      { from: 'dept', to: 'gm', branch: null, state: deptState === 'not_taken' ? 'not_taken' : 'upcoming' },
    ],
    takenBranchByNode: adminState === 'completed' ? { admin: 'false' } : {},
  }) as CycleGraph;

const docWith = (cycleGraph: CycleGraph, currentStep: number): DocumentDetail =>
  ({
    id: 'doc-1', number: 'CDV-1', status: DocumentStatus.InReview, currentStep, revision: 1,
    workflowSteps: [], steps: [], pendingHolders: [{ id: 'u1', name: 'Mona Admin' }],
    cycleGraph,
  }) as unknown as DocumentDetail;

describe('the live cycle graph', () => {
  it('draws the saved nodes and both branch wires, admin lit while the paper waits there', () => {
    const { container } = render(<LiveCycleGraph doc={docWith(graph('current', 'upcoming', 'upcoming'), 1)} />);
    expect(container.querySelectorAll('.lgraph__node')).toHaveLength(5);
    expect(container.querySelectorAll('.lgraph__wire')).toHaveLength(5);
    expect(container.querySelector('.lgraph__node--current')?.textContent).toContain('Mona Admin');
    expect(container.querySelector('.lgraph__wire--current')).toBeTruthy();
    // Both sides of the decision are labelled on their wires.
    expect(screen.getByText('Condition met')).toBeTruthy();
    expect(screen.getByText('Otherwise')).toBeTruthy();
  });

  it('moves the highlight to the false side and dims the true side when the poll brings the decision', () => {
    const { container, rerender } = render(<LiveCycleGraph doc={docWith(graph('current', 'upcoming', 'upcoming'), 1)} />);
    rerender(<LiveCycleGraph doc={docWith(graph('completed', 'not_taken', 'current'), 3)} />);
    const current = container.querySelector('.lgraph__node--current');
    expect(current?.getAttribute('aria-label')).toContain('Here now');
    expect(container.querySelectorAll('.lgraph__node--completed')).toHaveLength(2);
    expect(container.querySelectorAll('.lgraph__node--not_taken')).toHaveLength(1);
    expect(container.querySelectorAll('.lgraph__wire--not_taken')).toHaveLength(2);
    expect(container.querySelector('.lgraph__branch--false')?.className).toContain('lgraph__branch--current');
  });

  it('zooms and fits from its own controls', () => {
    render(<LiveCycleGraph doc={docWith(graph('current', 'upcoming', 'upcoming'), 1)} />);
    const before = screen.getByText(/%$/).textContent;
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(screen.getByText(/%$/).textContent).not.toBe(before);
    fireEvent.click(screen.getByRole('button', { name: 'Fit' }));
    expect(screen.getByRole('button', { name: 'Full screen' })).toBeTruthy();
  });
});
