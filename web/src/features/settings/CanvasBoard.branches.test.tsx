import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { CanvasBoard, type Board } from './CanvasBoard';
import { board, decisionBoard, labels, node } from './CanvasBoard.testUtils';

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

  it('names the true side with the condition itself and the false side Otherwise', () => {
    render(<CanvasBoard board={decision()} kinds={['condition', 'approval']} onChange={vi.fn()} {...labels} />);
    expect(screen.getByText('Amount greater than 5000')).toBeTruthy();
    expect(screen.getByText('Otherwise')).toBeTruthy();
  });

  it('routes a branch that skips cards above the row', () => {
    const { container } = render(<CanvasBoard board={decision()} kinds={['condition', 'approval']} onChange={vi.fn()} {...labels} />);
    const paths = [...container.querySelectorAll('path.cboard__edge')].map((path) => path.getAttribute('d') ?? '');
    const bypass = paths.find((path) => path.startsWith('M 328 62') && path.endsWith('880 71'));
    expect(bypass).toBeTruthy();
    expect(bypass).toContain(' 4,');
    expect(bypass).not.toBe('M 328 62 C 604 62, 604 71, 880 71');
  });

  it('carries a travelling dash on every connector', () => {
    const { container } = render(<CanvasBoard board={decision()} kinds={['condition', 'approval']} onChange={vi.fn()} {...labels} />);
    expect(container.querySelectorAll('path.cboard__pulse').length).toBe(decision().edges.length);
  });
});

describe('CanvasBoard side ports, wire, fullscreen and test route', () => {
  it('offers a labelled true port and a labelled false port on a card with a condition', () => {
    render(<CanvasBoard board={decisionBoard()} kinds={['approval']} onChange={vi.fn()} {...labels} />);
    const supervisor = screen.getByRole('button', { name: 'Supervisor' });
    expect(within(supervisor).getByRole('button', { name: 'Connect: True' })).toBeInTheDocument();
    expect(within(supervisor).getByRole('button', { name: 'Connect: False' })).toBeInTheDocument();
    expect(within(supervisor).getByText('True')).toBeInTheDocument();
    expect(within(supervisor).getByText('False')).toBeInTheDocument();
  });

  it('lands a false wire as false even when drawn first', async () => {
    const onChange = vi.fn();
    render(<CanvasBoard board={decisionBoard()} kinds={['approval']} onChange={onChange} {...labels} />);
    const supervisor = screen.getByRole('button', { name: 'Supervisor' });
    await userEvent.click(within(supervisor).getByRole('button', { name: 'Connect: False' }));
    await userEvent.click(screen.getByRole('button', { name: 'Accounts Manager' }));
    const next = onChange.mock.calls.at(-1)![0] as Board;
    expect(next.edges).toEqual([{ from: 'sup', to: 'am', branch: 'false' }]);
  });

  it('refuses a second wire from a side that is already wired', async () => {
    const onChange = vi.fn();
    const onRefuse = vi.fn();
    const drawn = { ...decisionBoard(), edges: [{ from: 'sup', to: 'cfo', branch: 'true' as const }] };
    render(<CanvasBoard board={drawn} kinds={['approval']} onChange={onChange} onRefuse={onRefuse} {...labels} />);
    const supervisor = screen.getByRole('button', { name: 'Supervisor' });
    await userEvent.click(within(supervisor).getByRole('button', { name: 'Connect: True' }));
    await userEvent.click(screen.getByRole('button', { name: 'Accounts Manager' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(onRefuse).toHaveBeenCalledWith(expect.stringContaining('True'));
  });

  it('draws the wire following the pointer while linking', async () => {
    const { container } = render(<CanvasBoard board={decisionBoard()} kinds={['approval']} onChange={vi.fn()} {...labels} />);
    await userEvent.click(within(screen.getByRole('button', { name: 'Supervisor' })).getByRole('button', { name: 'Connect: True' }));
    fireEvent.pointerMove(container.querySelector('.cboard__surface')!, { clientX: 500, clientY: 120 });
    expect(container.querySelector('path.cboard__wire--true')).toBeTruthy();
    expect(container.querySelector('circle.cboard__wireEnd')).toBeTruthy();
  });

  it('asks the board element for fullscreen', async () => {
    const request = vi.fn(() => Promise.resolve());
    Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', { configurable: true, value: request });
    Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: vi.fn(() => Promise.resolve()) });
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => null });
    render(<CanvasBoard board={board()} kinds={['approval']} onChange={vi.fn()} {...labels} />);
    await userEvent.click(screen.getByRole('button', { name: 'Full screen' }));
    expect(request).toHaveBeenCalledOnce();
  });

  it('runs a test route from sample values and lists the walked path with its side', async () => {
    const drawn = { ...decisionBoard(), edges: [
      { from: 'sup', to: 'cfo', branch: 'true' as const },
      { from: 'sup', to: 'am', branch: 'false' as const },
    ] };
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

  it('labels both ports on a subflow card by its linked paper', () => {
    const drawn: Board = {
      nodes: [
        { ...node('invoke', 'subflow', 'Cash voucher', 40, 40), config: { subflowTypeCode: 'CDV' } },
        node('accounting', 'approval', 'Accountant', 420, 40, 'accountant'),
        node('accounts', 'approval', 'Accounts Manager', 420, 220, 'accounts_manager'),
      ],
      edges: [{ from: 'invoke', to: 'accounting', branch: 'true' }, { from: 'invoke', to: 'accounts', branch: 'false' }],
    };
    const { container } = render(<CanvasBoard board={drawn} kinds={['subflow', 'approval']} onChange={vi.fn()} {...labels} />);
    expect(container.querySelector('.cboard__node--subflow')).toBeTruthy();
    expect(screen.getByText('Linked paper completed')).toBeTruthy();
    expect(screen.getByText('Linked paper did not complete')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Connect: True' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Connect: False' })).toBeTruthy();
  });
});
