import { describe, expect, it } from 'vitest';
import { approvalOrder, branchGraphProblem } from '../../src/domain/canvas-routing.js';

const node = (id: string, kind = 'approval', condition: unknown = null) => ({ id, kind, condition });
const condition = { field: 'amount', op: 'gt', value: '50000' };

describe('the canvas as a true/false route', () => {
  it('accepts a condition stage with one true and one false connection', () => {
    const nodes = [node('t', 'trigger'), node('a', 'approval', condition), node('b'), node('c')];
    const edges = [
      { from: 't', to: 'a' },
      { from: 'a', to: 'b', branch: 'true' as const },
      { from: 'a', to: 'c', branch: 'false' as const },
    ];
    expect(branchGraphProblem(nodes, edges)).toBeNull();
    // Both sides are numbered, true side first, whatever order the rows arrive in.
    expect(approvalOrder(nodes, [...edges].reverse())).toEqual(['a', 'b', 'c']);
  });

  it('refuses a condition with a missing, duplicated or plain side', () => {
    const nodes = [node('a', 'approval', condition), node('b'), node('c')];
    expect(branchGraphProblem(nodes, [{ from: 'a', to: 'b', branch: 'true' }])).toContain('exactly two');
    expect(
      branchGraphProblem(nodes, [
        { from: 'a', to: 'b', branch: 'true' },
        { from: 'a', to: 'c', branch: 'true' },
      ]),
    ).toContain('one true');
    expect(
      branchGraphProblem(nodes, [
        { from: 'a', to: 'b', branch: 'true' },
        { from: 'a', to: 'c' },
      ]),
    ).toContain('exactly two');
  });

  it('accepts a stage that draws two outcomes without a field condition', () => {
    // The stage asks a person, not a value: approved goes on, returned goes back. No condition needed.
    expect(
      branchGraphProblem(
        [node('a', 'sign'), node('b'), node('c')],
        [
          { from: 'a', to: 'b', branch: 'true' },
          { from: 'a', to: 'c', branch: 'false' },
        ],
      ),
    ).toBeNull();
  });

  it('refuses branch edges without a condition and unreadable conditions', () => {
    // One side alone is not two outcomes, whatever the stage is.
    expect(branchGraphProblem([node('a'), node('b')], [{ from: 'a', to: 'b', branch: 'true' }])).toContain('needs exactly one true');
    expect(
      branchGraphProblem(
        [node('a', 'approval', { field: 'amount', op: 'gt', value: 'lots' }), node('b'), node('c')],
        [
          { from: 'a', to: 'b', branch: 'true' },
          { from: 'a', to: 'c', branch: 'false' },
        ],
      ),
    ).toContain('needs a field');
    expect(branchGraphProblem([node('a'), node('b'), node('c')], [{ from: 'a', to: 'b' }, { from: 'a', to: 'c' }])).toContain('only one next');
  });
  it('accepts a subflow stage with one true and one false connection, numbered as a stage', () => {
    const nodes = [node('t', 'trigger'), node('a'), node('s', 'subflow'), node('b'), node('c')];
    const edges = [
      { from: 't', to: 'a' },
      { from: 'a', to: 's' },
      { from: 's', to: 'b', branch: 'true' as const },
      { from: 's', to: 'c', branch: 'false' as const },
    ];
    expect(branchGraphProblem(nodes, edges)).toBeNull();
    expect(approvalOrder(nodes, [...edges].reverse())).toEqual(['a', 's', 'b', 'c']);
  });

  it('refuses a subflow stage with a missing side, a plain side, or a condition', () => {
    const nodes = [node('s', 'subflow'), node('b'), node('c')];
    expect(branchGraphProblem(nodes, [{ from: 's', to: 'b', branch: 'true' }])).toContain('exactly two');
    expect(
      branchGraphProblem(nodes, [
        { from: 's', to: 'b', branch: 'true' },
        { from: 's', to: 'c' },
      ]),
    ).toContain('exactly two');
    expect(
      branchGraphProblem([node('s', 'subflow', condition), node('b'), node('c')], [
        { from: 's', to: 'b', branch: 'true' },
        { from: 's', to: 'c', branch: 'false' },
      ]),
    ).toContain('cannot carry a condition');
  });
});
