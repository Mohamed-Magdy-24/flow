import { describe, expect, it } from 'vitest';
import { conditionFields, evaluateNode, simulate, type SimBoard, type SimNode } from './canvasSimulation';

const node = (id: string, kind: string, extra: Partial<SimNode> = {}): SimNode => ({
  id,
  kind,
  condition: null,
  config: {},
  ...extra,
});

/** Trigger -> supervisor (amount > 5000 ? CFO : accounts manager) -> CFO. */
const cycle = (): SimBoard => ({
  nodes: [
    node('start', 'trigger'),
    node('sup', 'approval', { condition: { field: 'amount', op: 'gt', value: '5000' } }),
    node('am', 'approval'),
    node('cfo', 'approval'),
  ],
  edges: [
    { from: 'start', to: 'sup', branch: null },
    { from: 'sup', to: 'cfo', branch: 'true' },
    { from: 'sup', to: 'am', branch: 'false' },
    { from: 'am', to: 'cfo', branch: null },
  ],
});

describe('simulate', () => {
  it('takes the true side when the sample value meets the condition', () => {
    const result = simulate(cycle(), { amount: '9000' });
    expect(result.steps.map((s) => s.nodeId)).toEqual(['start', 'sup', 'cfo']);
    expect(result.steps[1]).toMatchObject({ side: 'true' });
    expect(result.stop).toBe('no-edge');
  });

  it('takes the false side otherwise, and the two sides meet again', () => {
    const result = simulate(cycle(), { amount: '100' });
    expect(result.steps.map((s) => s.nodeId)).toEqual(['start', 'sup', 'am', 'cfo']);
    expect(result.steps[1]).toMatchObject({ side: 'false' });
  });

  it('adds a stage only when the amount is over the threshold (#12)', () => {
    // Supervisor -> (amount > 5000 ? CFO, then accounts manager : accounts manager).
    const board: SimBoard = {
      nodes: [
        node('start', 'trigger'),
        node('sup', 'approval', { condition: { field: 'amount', op: 'gt', value: '5000' } }),
        node('cfo', 'approval'),
        node('am', 'approval'),
      ],
      edges: [
        { from: 'start', to: 'sup', branch: null },
        { from: 'sup', to: 'cfo', branch: 'true' },
        { from: 'sup', to: 'am', branch: 'false' },
        { from: 'cfo', to: 'am', branch: null },
      ],
    };
    expect(simulate(board, { amount: '9000' }).steps.map((s) => s.nodeId)).toEqual(['start', 'sup', 'cfo', 'am']);
    expect(simulate(board, { amount: '5000' }).steps.map((s) => s.nodeId)).toEqual(['start', 'sup', 'am']);
  });

  it('reads an unreadable value as false, never a pass, like the engine', () => {
    expect(simulate(cycle(), { amount: 'lots' }).steps[1]!.side).toBe('false');
    expect(simulate(cycle(), {}).steps[1]!.side).toBe('false');
  });

  it('stops and names the side that has no link drawn', () => {
    const board = cycle();
    board.edges = board.edges.filter((e) => e.branch !== 'true');
    const result = simulate(board, { amount: '9000' });
    expect(result.stop).toBe('missing-side');
    expect(result.missingSide).toBe('true');
    expect(result.steps.map((s) => s.nodeId)).toEqual(['start', 'sup']);
  });

  it('evaluates an automation condition tree from the card config', () => {
    const board: SimBoard = {
      nodes: [
        node('t', 'trigger'),
        node('c', 'condition', {
          config: {
            condition: {
              op: 'and',
              items: [
                { field: 'paper.amount', cmp: 'gte', value: '1000' },
                { field: 'paper.currency', cmp: 'in', value: 'EGP, USD' },
              ],
            },
          },
        }),
        node('yes', 'action'),
        node('no', 'end'),
      ],
      edges: [
        { from: 't', to: 'c', branch: null },
        { from: 'c', to: 'yes', branch: 'true' },
        { from: 'c', to: 'no', branch: 'false' },
      ],
    };
    expect(conditionFields(board)).toEqual(['paper.amount', 'paper.currency']);
    expect(simulate(board, { 'paper.amount': '2000', 'paper.currency': 'usd' }).steps.map((s) => s.nodeId)).toEqual(['t', 'c', 'yes']);
    const refused = simulate(board, { 'paper.amount': '2000', 'paper.currency': 'EUR' });
    expect(refused.steps.map((s) => s.nodeId)).toEqual(['t', 'c', 'no']);
    expect(refused.stop).toBe('end');
  });

  it('shows a loop body once, then its exit, instead of spinning', () => {
    const board: SimBoard = {
      nodes: [node('t', 'trigger'), node('loop', 'loop'), node('body', 'action'), node('done', 'end')],
      edges: [
        { from: 't', to: 'loop', branch: null },
        { from: 'loop', to: 'body', branch: 'body' },
        { from: 'body', to: 'loop', branch: null },
        { from: 'loop', to: 'done', branch: 'done' },
      ],
    };
    const result = simulate(board, {});
    expect(result.steps.map((s) => s.nodeId)).toEqual(['t', 'loop', 'body', 'loop', 'done']);
    expect(result.stop).toBe('end');
  });

  it('stops a drawn cycle at the guard instead of walking forever', () => {
    const board: SimBoard = {
      nodes: [node('a', 'action'), node('b', 'action')],
      edges: [
        { from: 'a', to: 'b', branch: null },
        { from: 'b', to: 'a', branch: null },
      ],
    };
    const result = simulate(board, {});
    expect(result.stop).toBe('loop-limit');
    expect(result.steps).toHaveLength(100);
  });

  it('has no verdict for a card without a condition, and nothing to walk on an empty board', () => {
    expect(evaluateNode(node('a', 'approval'), {})).toBeNull();
    expect(simulate({ nodes: [], edges: [] }, {})).toEqual({ steps: [], stop: 'empty', missingSide: null });
  });
  it('walks a subflow stage down the side the linked paper outcome chooses', () => {
    const board: SimBoard = {
      nodes: [
        node('start', 'trigger'),
        node('invoke', 'subflow', { config: { subflowTypeCode: 'CDV' } }),
        node('accounting', 'approval'),
        node('accounts', 'approval'),
      ],
      edges: [
        { from: 'start', to: 'invoke', branch: null },
        { from: 'invoke', to: 'accounting', branch: 'true' },
        { from: 'invoke', to: 'accounts', branch: 'false' },
      ],
    };
    expect(conditionFields(board)).toContain('subflow:CDV');
    expect(simulate(board, {}).steps.map((x) => x.nodeId)).toEqual(['start', 'invoke', 'accounting']);
    const failed = simulate(board, { 'subflow:CDV': 'false' });
    expect(failed.steps.map((x) => x.nodeId)).toEqual(['start', 'invoke', 'accounts']);
    expect(failed.steps[1]).toMatchObject({ side: 'false' });
  });
});
