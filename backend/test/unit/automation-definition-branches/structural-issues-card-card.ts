import { describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/domain/automation-definition.js';
import { node, edge, details, codes } from './definition-whose-shape-cannot-read.js';

describe('structural issues, card by card', () => {
it('names a duplicated card id', () => {
    const raw = { version: 1, nodes: [node('t', 'trigger', { type: 'webhook' }), node('e', 'end'), node('e', 'end')], edges: [edge('t', 'e')] };
    expect(details(raw)).toContain('duplicate_id');
  });
it('names every trigger after the first', () => {
    const raw = {
      version: 1,
      nodes: [node('t', 'trigger', { type: 'webhook' }), node('u', 'trigger', { type: 'schedule' }), node('e', 'end')],
      edges: [edge('t', 'e'), edge('u', 'e')],
    };
    const parsed = parseDefinition(raw);
    expect(parsed.issues).toContainEqual({ code: 'trigger_duplicate', nodeId: 'u' });
  });
it('names an edge to nowhere and an edge from a card to itself', () => {
    const raw = {
      version: 1,
      nodes: [node('t', 'trigger', { type: 'webhook' }), node('e', 'end')],
      edges: [edge('t', 'ghost'), edge('e', 'e')],
    };
    expect(details(raw)).toContain('t->ghost');
    expect(details(raw)).toContain('self');
    expect(details(raw)).toContain('end_out');
  });
it('a trigger must lead out exactly once, on the plain connector', () => {
    const none = { version: 1, nodes: [node('t', 'trigger', { type: 'webhook' }), node('e', 'end')], edges: [] };
    expect(details(none)).toContain('trigger_out');
    const two = {
      version: 1,
      nodes: [node('t', 'trigger', { type: 'webhook' }), node('e', 'end'), node('f', 'end')],
      edges: [edge('t', 'e'), edge('t', 'f')],
    };
    expect(details(two)).toContain('trigger_out');
    const labelled = {
      version: 1,
      nodes: [node('t', 'trigger', { type: 'webhook' }), node('e', 'end')],
      edges: [edge('t', 'e', 'true')],
    };
    expect(details(labelled)).toContain('trigger_out');
  });
it('an unknown trigger type is named on its card', () => {
    const raw = { version: 1, nodes: [node('t', 'trigger', { type: 'whenever' }), node('e', 'end')], edges: [edge('t', 'e')] };
    expect(codes(raw)).toContain('trigger_unknown');
  });
it('a condition card needs one true and one false connector, and a readable condition', () => {
    const duplicated = {
      version: 1,
      nodes: [
        node('t', 'trigger', { type: 'webhook' }),
        node('c', 'condition', { condition: { field: 'paper.amount', cmp: 'gt', value: '1' } }),
        node('e', 'end'),
      ],
      edges: [edge('t', 'c'), edge('c', 'e', 'true'), edge('c', 'e', 'true')],
    };
    expect(codes(duplicated)).toContain('branch_incomplete');
    const unreadable = {
      version: 1,
      nodes: [node('t', 'trigger', { type: 'webhook' }), node('c', 'condition', { condition: { field: 'x' } }), node('e', 'end')],
      edges: [edge('t', 'c'), edge('c', 'e', 'true'), edge('c', 'e', 'false')],
    };
    expect(codes(unreadable)).toContain('definition_invalid');
    const sound = {
      version: 1,
      nodes: [
        node('t', 'trigger', { type: 'webhook' }),
        node('c', 'condition', { condition: { op: 'not', item: { field: 'paper.status', cmp: 'eq', value: 'PAID' } } }),
        node('e', 'end'),
        node('f', 'end'),
      ],
      edges: [edge('t', 'c'), edge('c', 'e', 'true'), edge('c', 'f', 'false')],
    };
    expect(parseDefinition(sound).issues).toEqual([]);
  });
it('an action card needs a known action and one way out; an unreachable one is reported once', () => {
    const unknown = {
      version: 1,
      nodes: [node('t', 'trigger', { type: 'webhook' }), node('a', 'action', { action: 'explode' }), node('e', 'end')],
      edges: [edge('t', 'a'), edge('a', 'e')],
    };
    expect(codes(unknown)).toContain('action_unknown');
    const stranded = {
      version: 1,
      nodes: [node('t', 'trigger', { type: 'paper_created' }), node('a', 'action', { action: 'decide', target: 'trigger_paper', decision: 'approve' })],
      edges: [edge('t', 'a')],
    };
    expect(details(stranded)).toContain('action_out');
    const unreachable = {
      version: 1,
      nodes: [node('t', 'trigger', { type: 'webhook' }), node('e', 'end'), node('a', 'action', { action: 'decide', target: 'created_paper', decision: 'return' })],
      edges: [edge('t', 'e')],
    };
    expect(codes(unreachable)).toContain('node_unreachable');
    expect(details(unreachable)).not.toContain('action_out');
  });
it('a wait card needs a readable wait and one way out', () => {
    const bad = {
      version: 1,
      nodes: [node('t', 'trigger', { type: 'webhook' }), node('w', 'wait', { kind: 'whenever' }), node('e', 'end')],
      edges: [edge('t', 'w'), edge('w', 'e')],
    };
    expect(codes(bad)).toContain('definition_invalid');
    const stranded = {
      version: 1,
      nodes: [node('t', 'trigger', { type: 'webhook' }), node('w', 'wait', { kind: 'duration', seconds: 60 })],
      edges: [edge('t', 'w')],
    };
    expect(details(stranded)).toContain('wait_out');
  });
it('a sound loop returns to its own card and then finishes', () => {
    const raw = {
      version: 1,
      nodes: [
        node('t', 'trigger', { type: 'webhook' }),
        node('l', 'loop', { items: 'event.body.lines', maxIterations: 5 }),
        node('a', 'action', { action: 'notify', audience: 'owner', subjectEn: 's', subjectAr: 's', bodyEn: 'b', bodyAr: 'b' }),
        node('e', 'end'),
      ],
      edges: [edge('t', 'l'), edge('l', 'a', 'body'), edge('a', 'l'), edge('l', 'e', 'done')],
    };
    expect(parseDefinition(raw).issues).toEqual([]);
  });
it('a loop needs its bound, both connectors, and no loop inside it', () => {
    const unbounded = {
      version: 1,
      nodes: [node('t', 'trigger', { type: 'webhook' }), node('l', 'loop', { items: 'event.body.lines', maxIterations: 0 }), node('e', 'end')],
      edges: [edge('t', 'l'), edge('l', 'e', 'body'), edge('l', 'e', 'done')],
    };
    expect(codes(unbounded)).toContain('loop_unbounded');
    const missingDone = {
      version: 1,
      nodes: [node('t', 'trigger', { type: 'webhook' }), node('l', 'loop', { items: 'event.body.lines', maxIterations: 5 }), node('e', 'end')],
      edges: [edge('t', 'l'), edge('l', 'e', 'body')],
    };
    expect(details(missingDone)).toContain('body_done');
    const nested = {
      version: 1,
      nodes: [
        node('t', 'trigger', { type: 'webhook' }),
        node('l', 'loop', { items: 'event.body.lines', maxIterations: 5 }),
        node('m', 'loop', { items: 'event.body.rows', maxIterations: 5 }),
        node('e', 'end'),
      ],
      edges: [edge('t', 'l'), edge('l', 'm', 'body'), edge('m', 'm', 'body'), edge('m', 'l', 'done'), edge('l', 'e', 'done')],
    };
    expect(codes(nested)).toContain('loop_nested');
  });
it('a cycle outside a loop is refused, because it would run forever', () => {
    const raw = {
      version: 1,
      nodes: [
        node('t', 'trigger', { type: 'paper_created' }),
        node('a', 'action', { action: 'decide', target: 'trigger_paper', decision: 'approve' }),
        node('b', 'action', { action: 'decide', target: 'trigger_paper', decision: 'return' }),
      ],
      edges: [edge('t', 'a'), edge('a', 'b'), edge('b', 'a')],
    };
    expect(details(raw)).toContain('cycle');
  });
});
