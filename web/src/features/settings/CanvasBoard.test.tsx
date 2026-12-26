import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { CanvasBoard, type Board } from './CanvasBoard';
import { board, labels, node } from './CanvasBoard.testUtils';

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
    await userEvent.click(within(screen.getByRole('button', { name: 'Submitted' })).getByRole('button', { name: 'Connect' }));
    await userEvent.click(screen.getByRole('button', { name: 'Department manager' }));
    const next = onChange.mock.calls.at(-1)![0] as Board;
    expect(next.edges).toHaveLength(1);
    expect(next.edges[0]).toEqual({ from: 'a', to: 'b', branch: null });
  });

  it("gives a decision's second edge the remaining side", async () => {
    const onChange = vi.fn();
    const drawn = { ...board(), nodes: [...board().nodes, node('c', 'action', 'Pay', 600, 40)], edges: [
      { from: 'a', to: 'b', branch: null },
      { from: 'b', to: 'c', branch: 'true' as const },
    ] };
    render(<CanvasBoard board={drawn} kinds={['trigger', 'approval', 'action']} onChange={onChange} {...labels} />);
    await userEvent.click(within(screen.getByRole('button', { name: 'Department manager' })).getByRole('button', { name: 'Connect' }));
    await userEvent.click(screen.getByRole('button', { name: 'Submitted' }));
    expect(onChange.mock.calls.at(-1)![0].edges.find((edge: Board['edges'][number]) => edge.from === 'b' && edge.to === 'a')).toEqual({ from: 'b', to: 'a', branch: 'false' });
  });

  it('refuses a third edge from a decision that already has both sides', async () => {
    const onChange = vi.fn();
    const onRefuse = vi.fn();
    const drawn = { ...board(), nodes: [...board().nodes, node('c', 'action', 'Pay', 600, 40), node('d', 'action', 'Close', 600, 200)], edges: [
      { from: 'a', to: 'b', branch: null },
      { from: 'b', to: 'c', branch: 'true' as const },
      { from: 'b', to: 'd', branch: 'false' as const },
    ] };
    render(<CanvasBoard board={drawn} kinds={['trigger', 'approval', 'action']} onChange={onChange} onRefuse={onRefuse} {...labels} />);
    await userEvent.click(within(screen.getByRole('button', { name: 'Department manager' })).getByRole('button', { name: 'Connect' }));
    await userEvent.click(screen.getByRole('button', { name: 'Submitted' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(onRefuse).toHaveBeenCalledOnce();
  });

  it('deletes a node and the links that touched it', async () => {
    const onChange = vi.fn();
    render(<CanvasBoard board={board()} kinds={['trigger', 'approval']} onChange={onChange} {...labels} />);
    await userEvent.click(within(screen.getByRole('button', { name: 'Submitted' })).getByRole('button', { name: 'Delete' }));
    const next = onChange.mock.calls[0]![0] as Board;
    expect(next.nodes.map((item) => item.id)).toEqual(['b']);
    expect(next.edges).toHaveLength(0);
  });

  it('opens the inspector for the node that was clicked', async () => {
    render(<CanvasBoard board={board()} kinds={['trigger', 'approval']} onChange={vi.fn()} {...labels} inspector={(item) => <p>inspector for {item.label}</p>} />);
    await userEvent.click(screen.getByRole('button', { name: 'Department manager' }));
    expect(screen.getByText('inspector for Department manager')).toBeInTheDocument();
  });
});
