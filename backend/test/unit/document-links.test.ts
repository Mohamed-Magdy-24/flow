import { describe, expect, it } from 'vitest';
import { blockingParents, type ParentLink } from '../../src/domain/document-links.js';

const link = (over: Partial<ParentLink>): ParentLink => ({
  parentId: 'p1',
  parentNumber: 'CDV-BNF-2026-00001',
  parentCode: null,
  parentTypeCode: 'PO',
  parentNavCode: null,
  parentStatus: 'DRAFT',
  parentSummary: 'Spare parts',
  required: true,
  nodeLabel: null,
  branch: null,
  kind: 'spawn',
  ...over,
});

describe('paper to paper links', () => {
  it('never lets a subflow parent hold its child back: the parent is waiting on the child', () => {
    expect(blockingParents([link({ kind: 'subflow', parentStatus: 'IN_REVIEW' })])).toHaveLength(0);
  });

  it('holds a child back while a required parent is not approved', () => {
    expect(blockingParents([link({ parentStatus: 'IN_REVIEW' })])).toHaveLength(1);
    expect(blockingParents([link({ parentStatus: 'RETURNED' })])).toHaveLength(1);
    expect(blockingParents([link({ parentStatus: 'CANCELLED' })])).toHaveLength(1);
  });

  it('lets the child through once the required parent is approved', () => {
    expect(blockingParents([link({ parentStatus: 'APPROVED' })])).toHaveLength(0);
    expect(blockingParents([link({ parentStatus: 'PAID' })])).toHaveLength(0);
  });

  it('never blocks on an informational link, whatever the parent state', () => {
    expect(blockingParents([link({ required: false, parentStatus: 'DRAFT' })])).toHaveLength(0);
  });

  it('names every blocking parent, not just the first', () => {
    const blocking = blockingParents([link({ parentId: 'a' }), link({ parentId: 'b', parentStatus: 'IN_REVIEW' }), link({ parentId: 'c', parentStatus: 'APPROVED' })]);
    expect(blocking.map((b) => b.parentId)).toEqual(['a', 'b']);
  });
});
