import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { CanvasBoard, type Board } from './CanvasBoard';

const node = (id: string, kind: string, label: string, posX: number, posY: number, ownerRole: string | null = null): Board['nodes'][number] => ({
  id,
  kind,
  label,
  icon: kind,
  posX,
  posY,
  ownerKind: ownerRole ? 'role' : 'none',
  ownerUserId: null,
  ownerRole,
  stepNo: null,
  config: {},
  condition: null,
});

const board = (): Board => ({
  nodes: [node('a', 'trigger', 'Submitted', 40, 40), node('b', 'approval', 'Department manager', 320, 40, 'dept_manager')],
  edges: [{ from: 'a', to: 'b' }],
});

const labels = {
  kindLabel: (kind: string) => kind,
  ownerLabel: (n: Board['nodes'][number]) => n.ownerRole,
};

describe('CanvasBoard', () => {
  it('draws each node as a card and each link as an edge', () => {
    const { container } = render(<CanvasBoard board={board()} kinds={['trigger', 'approval']} onChange={vi.fn()} {...labels} />);
    expect(screen.getByRole('button', { name: 'Submitted' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Department manager' })).toBeInTheDocument();
    expect(container.querySelectorAll('.cboard__edge')).toHaveLength(1);
  });

  it('adds a node of the chosen kind', async () => {
    const onChange = vi.fn();
    render(<CanvasBoard board={board()} kinds={['trigger', 'approval']} onChange={onChange} {...labels} />);
    await userEvent.click(screen.getByRole('button', { name: /approval/i }));
    const next = onChange.mock.calls[0]![0] as Board;
    expect(next.nodes).toHaveLength(3);
    expect(next.nodes[2]!.kind).toBe('approval');
    expect(next.nodes[2]!.posY).toBeGreaterThan(next.nodes[1]!.posY);
  });

  it('links the selected node to the card picked next', async () => {
    const onChange = vi.fn();
    render(<CanvasBoard board={{ ...board(), edges: [] }} kinds={['trigger', 'approval']} onChange={onChange} {...labels} />);
    const submitted = screen.getByRole('button', { name: 'Submitted' });
    await userEvent.click(within(submitted).getByRole('button', { name: 'Connect' }));
    await userEvent.click(screen.getByRole('button', { name: 'Department manager' }));
    const next = onChange.mock.calls.at(-1)![0] as Board;
    expect(next.edges).toHaveLength(1);
    expect(next.edges[0]).toEqual({ from: 'a', to: 'b' });
  });

  it('deletes a node and the links that touched it', async () => {
    const onChange = vi.fn();
    render(<CanvasBoard board={board()} kinds={['trigger', 'approval']} onChange={onChange} {...labels} />);
    await userEvent.click(within(screen.getByRole('button', { name: 'Submitted' })).getByRole('button', { name: 'Delete' }));
    const next = onChange.mock.calls[0]![0] as Board;
    expect(next.nodes.map((n) => n.id)).toEqual(['b']);
    expect(next.edges).toHaveLength(0);
  });

  it('opens the inspector for the node that was clicked', async () => {
    render(<CanvasBoard board={board()} kinds={['trigger', 'approval']} onChange={vi.fn()} {...labels} inspector={(n) => <p>inspector for {n.label}</p>} />);
    await userEvent.click(screen.getByRole('button', { name: 'Department manager' }));
    expect(screen.getByText('inspector for Department manager')).toBeInTheDocument();
  });
});
