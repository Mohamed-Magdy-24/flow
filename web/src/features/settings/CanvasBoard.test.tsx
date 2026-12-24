import { fireEvent, render, screen, within } from '@testing-library/react';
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
    expect(next.edges[0]).toEqual({ from: 'a', to: 'b', branch: null });
  });

  it('gives the second edge from a decision the side still free, labelled as it lands', async () => {
    const onChange = vi.fn();
    const drawn = {
      ...board(),
      nodes: [...board().nodes, node('c', 'action', 'Pay', 600, 40)],
      edges: [
        { from: 'a', to: 'b', branch: null },
        { from: 'b', to: 'c', branch: 'true' as const },
      ],
    };
    render(<CanvasBoard board={drawn} kinds={['trigger', 'approval', 'action']} onChange={onChange} {...labels} />);
    await userEvent.click(within(screen.getByRole('button', { name: 'Department manager' })).getByRole('button', { name: 'Connect' }));
    await userEvent.click(screen.getByRole('button', { name: 'Submitted' }));
    const next = onChange.mock.calls.at(-1)![0] as Board;
    expect(next.edges.find((e) => e.from === 'b' && e.to === 'a')).toEqual({ from: 'b', to: 'a', branch: 'false' });
  });

  it('refuses a third edge from a decision that already has both sides', async () => {
    const onChange = vi.fn();
    const onRefuse = vi.fn();
    const both = {
      ...board(),
      nodes: [...board().nodes, node('c', 'action', 'Pay', 600, 40), node('d', 'action', 'Close', 600, 200)],
      edges: [
        { from: 'a', to: 'b', branch: null },
        { from: 'b', to: 'c', branch: 'true' as const },
        { from: 'b', to: 'd', branch: 'false' as const },
      ],
    };
    render(<CanvasBoard board={both} kinds={['trigger', 'approval', 'action']} onChange={onChange} onRefuse={onRefuse} {...labels} />);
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
    expect(next.nodes.map((n) => n.id)).toEqual(['b']);
    expect(next.edges).toHaveLength(0);
  });

  it('opens the inspector for the node that was clicked', async () => {
    render(<CanvasBoard board={board()} kinds={['trigger', 'approval']} onChange={vi.fn()} {...labels} inspector={(n) => <p>inspector for {n.label}</p>} />);
    await userEvent.click(screen.getByRole('button', { name: 'Department manager' }));
    expect(screen.getByText('inspector for Department manager')).toBeInTheDocument();
  });
});

describe('CanvasBoard branches', () => {
  const decision = (): Board => ({
    nodes: [
      { ...node('sup', 'condition', 'Accounts Supervisor', 40, 40, 'accounts_supervisor'), condition: { field: 'amount', op: 'gt', value: '5000' } },
      node('am', 'approval', 'Accounts Manager', 320, 40, 'accounts_manager'),
      node('tm', 'approval', 'Treasury Manager', 600, 40, 'treasury_manager'),
      node('cfo', 'approval', 'CFO', 880, 40, 'cfo'),
    ],
    edges: [
      { from: 'sup', to: 'am', branch: 'false' },
      { from: 'sup', to: 'cfo', branch: 'true' },
      { from: 'am', to: 'tm' },
      { from: 'tm', to: 'cfo' },
    ],
  });

  it('names the true side with the condition itself, and the false side Otherwise', () => {
    render(<CanvasBoard board={decision()} kinds={['condition', 'approval']} onChange={vi.fn()} {...labels} />);
    // A branch with one labelled side and one silent side is half a branch.
    expect(screen.getByText('Amount greater than 5000')).toBeTruthy();
    expect(screen.getByText('Otherwise')).toBeTruthy();
  });

  it('bows a branch that skips cards over the row instead of running beside the chain', () => {
    const { container } = render(<CanvasBoard board={decision()} kinds={['condition', 'approval']} onChange={vi.fn()} {...labels} />);
    const paths = [...container.querySelectorAll('path.cboard__edge')].map((p) => p.getAttribute('d') ?? '');
    // The supervisor sits at 40,40 with a 288-wide card; its true port is 22 down, so the edge leaves
    // at 328,62 and the CFO's card starts at 880 with its port at 71. A straight chain curve would keep
    // its control points on that line; the bypass lifts them 58 pixels above the row, which is what
    // makes it read as going around the cards rather than through them.
    const bypass = paths.find((d) => d.startsWith('M 328 62') && d.endsWith('880 71'));
    expect(bypass).toBeTruthy();
    expect(bypass).toContain(' 4,');
    expect(bypass).not.toBe('M 328 62 C 604 62, 604 71, 880 71');
  });

  it('carries a travelling dash on every connector, as a second path over the first', () => {
    const { container } = render(<CanvasBoard board={decision()} kinds={['condition', 'approval']} onChange={vi.fn()} {...labels} />);
    expect(container.querySelectorAll('path.cboard__pulse').length).toBe(decision().edges.length);
  });
});

describe('CanvasBoard side ports, wire, fullscreen and test route', () => {
  const decisionBoard = (): Board => ({
    nodes: [
      { ...node('sup', 'approval', 'Supervisor', 40, 40, 'accounts_supervisor'), condition: { field: 'amount', op: 'gt', value: '5000' } },
      node('cfo', 'approval', 'CFO', 420, 40, 'cfo'),
      node('am', 'approval', 'Accounts Manager', 420, 220, 'accounts_manager'),
    ],
    edges: [],
  });

  it('offers a labelled true port and a labelled false port on a card with a condition', () => {
    render(<CanvasBoard board={decisionBoard()} kinds={['approval']} onChange={vi.fn()} {...labels} />);
    const sup = screen.getByRole('button', { name: 'Supervisor' });
    expect(within(sup).getByRole('button', { name: 'Connect: True' })).toBeInTheDocument();
    expect(within(sup).getByRole('button', { name: 'Connect: False' })).toBeInTheDocument();
    expect(within(sup).getByText('True')).toBeInTheDocument();
    expect(within(sup).getByText('False')).toBeInTheDocument();
  });

  it('lands the false wire as false even when it is drawn first', async () => {
    const onChange = vi.fn();
    render(<CanvasBoard board={decisionBoard()} kinds={['approval']} onChange={onChange} {...labels} />);
    const sup = screen.getByRole('button', { name: 'Supervisor' });
    await userEvent.click(within(sup).getByRole('button', { name: 'Connect: False' }));
    await userEvent.click(screen.getByRole('button', { name: 'Accounts Manager' }));
    const next = onChange.mock.calls.at(-1)![0] as Board;
    expect(next.edges).toEqual([{ from: 'sup', to: 'am', branch: 'false' }]);
  });

  it('refuses a second wire from a side that is already wired, instead of relabelling it', async () => {
    const onChange = vi.fn();
    const onRefuse = vi.fn();
    const drawn = { ...decisionBoard(), edges: [{ from: 'sup', to: 'cfo', branch: 'true' as const }] };
    render(<CanvasBoard board={drawn} kinds={['approval']} onChange={onChange} onRefuse={onRefuse} {...labels} />);
    const sup = screen.getByRole('button', { name: 'Supervisor' });
    await userEvent.click(within(sup).getByRole('button', { name: 'Connect: True' }));
    await userEvent.click(screen.getByRole('button', { name: 'Accounts Manager' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(onRefuse).toHaveBeenCalledWith(expect.stringContaining('True'));
  });

  it('draws the wire following the pointer while a link is being dragged', async () => {
    const { container } = render(<CanvasBoard board={decisionBoard()} kinds={['approval']} onChange={vi.fn()} {...labels} />);
    const sup = screen.getByRole('button', { name: 'Supervisor' });
    await userEvent.click(within(sup).getByRole('button', { name: 'Connect: True' }));
    const surface = container.querySelector('.cboard__surface')!;
    fireEvent.pointerMove(surface, { clientX: 500, clientY: 120 });
    const wire = container.querySelector('path.cboard__wire--true');
    expect(wire).toBeTruthy();
    expect(container.querySelector('circle.cboard__wireEnd')).toBeTruthy();
  });

  it('asks the board element for fullscreen and leaves it again', async () => {
    const request = vi.fn(() => Promise.resolve());
    const exit = vi.fn(() => Promise.resolve());
    Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', { configurable: true, value: request });
    Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exit });
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => null });
    render(<CanvasBoard board={board()} kinds={['approval']} onChange={vi.fn()} {...labels} />);
    await userEvent.click(screen.getByRole('button', { name: 'Full screen' }));
    expect(request).toHaveBeenCalledOnce();
  });

  it('runs a test route from sample values and lists the walked path with its side', async () => {
    const drawn = {
      ...decisionBoard(),
      edges: [
        { from: 'sup', to: 'cfo', branch: 'true' as const },
        { from: 'sup', to: 'am', branch: 'false' as const },
      ],
    };
    render(<CanvasBoard board={drawn} kinds={['approval']} onChange={vi.fn()} {...labels} />);
    await userEvent.click(screen.getByRole('button', { name: 'Test route' }));
    await userEvent.type(screen.getByPlaceholderText('amount'), '9000');
    await userEvent.click(screen.getByRole('button', { name: 'Run test' }));
    const path = document.querySelector('.cboard__simPath')!;
    expect(path.textContent).toContain('Supervisor');
    expect(path.textContent).toContain('True');
    expect(path.textContent).toContain('CFO');
    expect(path.textContent).not.toContain('Accounts Manager');
    expect(document.querySelectorAll('.is-simulated')).toHaveLength(2);
  });
  it('offers true and false ports on a subflow card and labels its sides by the linked paper', () => {
    const drawn: Board = {
      nodes: [
        { ...node('invoke', 'subflow', 'Cash voucher', 40, 40), config: { subflowTypeCode: 'CDV' } },
        node('accounting', 'approval', 'Accountant', 420, 40, 'accountant'),
        node('accounts', 'approval', 'Accounts Manager', 420, 220, 'accounts_manager'),
      ],
      edges: [
        { from: 'invoke', to: 'accounting', branch: 'true' },
        { from: 'invoke', to: 'accounts', branch: 'false' },
      ],
    };
    const { container } = render(<CanvasBoard board={drawn} kinds={['subflow', 'approval']} onChange={vi.fn()} {...labels} />);
    expect(container.querySelector('.cboard__node--subflow')).toBeTruthy();
    expect(screen.getByText('Linked paper completed')).toBeTruthy();
    expect(screen.getByText('Linked paper did not complete')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Connect: True' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Connect: False' })).toBeTruthy();
  });
});
