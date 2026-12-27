import { describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/domain/automation-definition.js';
import { node, edge, details, createPaper, codes } from './definition-whose-shape-cannot-read.js';

describe('what the trigger can never supply is refused at publish', () => {
  const board = (triggerType: string, action: Record<string, unknown>) => ({
    version: 1,
    nodes: [node('t', 'trigger', { type: triggerType }), node('a', 'action', action), node('e', 'end')],
    edges: [edge('t', 'a'), edge('a', 'e')],
  });

  it('a fixed factory or creator must be named', () => {
    expect(details(board('paper_created', createPaper({ siteFrom: 'fixed' })))).toContain('site');
    expect(details(board('paper_created', createPaper({ creatorFrom: 'fixed' })))).toContain('creator');
    const named = createPaper({
      siteFrom: 'fixed',
      siteId: '11111111-1111-4111-8111-111111111111',
      creatorFrom: 'fixed',
      creatorId: '22222222-2222-4222-8222-222222222222',
    });
    expect(parseDefinition(board('webhook', named)).issues).toEqual([]);
  });

  it('a webhook or schedule carries no actor and no paper; a deadline carries the paper only', () => {
    expect(codes(board('webhook', createPaper({ creatorFrom: 'trigger_actor' })))).toContain('account_unknown');
    expect(codes(board('schedule', createPaper({ creatorFrom: 'trigger_actor' })))).toContain('account_unknown');
    expect(codes(board('deadline_passed', createPaper({ creatorFrom: 'trigger_actor' })))).toContain('account_unknown');
    expect(details(board('webhook', createPaper()))).toContain('trigger_paper');
    expect(parseDefinition(board('deadline_passed', createPaper())).issues).toEqual([]);
    expect(parseDefinition(board('paper_created', createPaper({ creatorFrom: 'trigger_actor' }))).issues).toEqual([]);
  });

  it('an action on the trigger paper needs a trigger that carries one', () => {
    const setField = { action: 'set_field', target: 'trigger_paper', field: 'note', value: 'x' };
    expect(codes(board('webhook', setField))).toContain('paper_not_found');
    expect(codes(board('schedule', { action: 'decide', target: 'trigger_paper', decision: 'approve' }))).toContain('paper_not_found');
    expect(codes(board('webhook', { action: 'assign_stage', target: 'trigger_paper', toRole: 'cfo' }))).toContain('paper_not_found');
    expect(parseDefinition(board('paper_submitted', setField)).issues).toEqual([]);
    expect(parseDefinition(board('webhook', { ...setField, target: 'created_paper' })).issues).toEqual([]);
  });
});
