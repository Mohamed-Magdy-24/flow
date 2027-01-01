import { describe, expect, it } from 'vitest';
import { boardRefusal, saveRefusal } from './canvasRefusalFields';

/**
 * A refused board save says where the fault is: nodes.3.label is the fourth stage's own name, not
 * something to hunt for on a canvas of eighty boxes. The board-level list keeps whatever is not a
 * node value (a connector, or the node list itself) so nothing is silently dropped.
 */
describe('a refused board save says where the fault is', () => {
  it('puts a node value on its own node, by payload index', () => {
    const refusal = boardRefusal({ 'nodes.2.label': 'A name is needed.', 'nodes.0.posX': 'Out of range.' });
    expect(refusal.nodes).toEqual({ '2': { label: 'A name is needed.' }, '0': { posX: 'Out of range.' } });
    expect(refusal.board).toEqual({});
  });

  it('keeps a connector and a whole-list refusal on the board', () => {
    const refusal = boardRefusal({ 'edges.5.to': 'That stage is gone.', nodes: 'Too many stages.' });
    expect(refusal.nodes).toEqual({});
    expect(refusal.board).toEqual({ 'edges.5.to': 'That stage is gone.', nodes: 'Too many stages.' });
  });

  it('drops the refusal reason, which is the cause and not a field', () => {
    const refusal = boardRefusal({ reason: 'month_closed', 'nodes.1.label': 'A name is needed.' });
    expect(refusal.nodes).toEqual({ '1': { label: 'A name is needed.' } });
    expect(refusal.board).toEqual({});
  });

  it('says nothing when nothing was refused', () => {
    expect(boardRefusal({})).toEqual({ nodes: {}, board: {} });
  });
});

describe('a refusal is read back as the nodes the screen holds', () => {
  const ids = ['a', 'b', 'c'];
  it('keys the sentences by node id', () => {
    const refusal = saveRefusal({ 'nodes.1.label': 'A name is needed.' }, (i) => ids[i]);
    expect(refusal.nodes).toEqual({ b: { label: 'A name is needed.' } });
    expect(refusal.board).toEqual({});
  });

  it('keeps a place that no longer maps to a node on the board', () => {
    const refusal = saveRefusal({ 'nodes.9.label': 'A name is needed.' }, (i) => ids[i]);
    expect(refusal.nodes).toEqual({});
    expect(refusal.board).toEqual({ 'nodes.9': 'A name is needed.' });
  });
});
