import { describe, expect, it } from 'vitest';
import { validateCanvas, type ValidationNode } from './canvasValidation';

const node = (patch: Partial<ValidationNode>): ValidationNode => ({
  id: 'a', kind: 'approval', label: 'A', ownerKind: 'role', ownerRole: 'cfo', condition: null, ...patch,
});

describe('validateCanvas (#3 live validation)', () => {
  it('a sound route has no issues', () => {
    const nodes = [node({ id: 't', kind: 'trigger', label: 'Start' }), node({ id: 'a' }), node({ id: 'b', label: 'B' })];
    expect(validateCanvas(nodes, [{ from: 't', to: 'a' }, { from: 'a', to: 'b' }])).toEqual([]);
  });
  it('flags duplicate ids, dangling/self/duplicate edges before save', () => {
    const issues = validateCanvas([node({}), node({})], [{ from: 'a', to: 'a' }, { from: 'a', to: 'ghost' }, { from: 'a', to: 'a' }]);
    expect(issues.map((i) => i.code)).toEqual(expect.arrayContaining(['duplicateId', 'selfEdge', 'danglingEdge', 'duplicateEdge']));
  });
  it('a condition stage missing a side, and a holderless stage, are named', () => {
    const nodes = [
      node({ id: 't', kind: 'trigger', label: 'Start' }),
      node({ id: 'a', condition: { field: 'amount', op: 'gt', value: 1 } }),
      node({ id: 'b', label: 'B', ownerKind: 'none', ownerRole: null }),
    ];
    const issues = validateCanvas(nodes, [{ from: 't', to: 'a' }, { from: 'a', to: 'b', branch: 'true' }]);
    expect(issues).toContainEqual(expect.objectContaining({ code: 'branchSides', nodeId: 'a' }));
    expect(issues).toContainEqual(expect.objectContaining({ code: 'noHolder', nodeId: 'b', severity: 'warning' }));
  });
  it('an orphan card nothing reaches is a warning, not silence', () => {
    const nodes = [node({ id: 't', kind: 'trigger', label: 'Start' }), node({ id: 'a' }), node({ id: 'z', label: 'Z' })];
    // z points at a, so it is not a root and the trigger walk never reaches it.
    const issues = validateCanvas(nodes, [{ from: 't', to: 'a' }, { from: 'z', to: 'a' }]);
    expect(issues).toContainEqual(expect.objectContaining({ code: 'unreachable', nodeId: 'z' }));
  });
});
