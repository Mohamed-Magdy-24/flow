import { describe, expect, it } from 'vitest';
import { droppedTemplateKeys, evaluateCondition, renderJson, renderText, renderTextMarking, resolvePath } from '../../src/domain/automation-condition.js';
import {
  actionConfigSchema,
  isKnownFieldRef,
  loopConfigSchema,
  parseDefinition,
  referencedFieldKeys,
  templatePaths,
  triggerConfigSchema,
  triggerOf,
  waitConfigSchema,
  type AutomationDefinition,
} from '../../src/domain/automation-definition.js';

/**
 * A definition is checked before it can run: every malformed board shape must
 * come back as named issues pointing at the card that carries them, because
 * the canvas shows the person exactly that card. The rendering half is what a
 * run sends, so a hidden value must be absent, not blank.
 */

const node = (id: string, kind: string, config: Record<string, unknown> = {}) => ({ id, kind, labelEn: id, labelAr: id, x: 0, y: 0, config });
const edge = (from: string, to: string, when: string | null = null) => ({ from, to, when });
const codes = (raw: unknown): string[] => parseDefinition(raw).issues.map((i) => i.code);
const details = (raw: unknown): (string | undefined)[] => parseDefinition(raw).issues.map((i) => i.detail);

const createPaper = (over: Record<string, unknown> = {}) => ({
  action: 'create_paper',
  typeCode: 'PR',
  siteFrom: 'trigger',
  creatorFrom: 'acting_account',
  summary: 'New paper',
  ...over,
});

describe('a definition whose shape cannot be read', () => {
  it.each([
    null,
    'a board',
    {},
    { version: 0, nodes: [node('e', 'end')], edges: [] },
    { version: 1, nodes: [], edges: [] },
    { version: 1, nodes: [node('BAD ID', 'end')], edges: [] },
    { version: 1, nodes: [node('e', 'invented')], edges: [] },
    { version: 1, nodes: [{ ...node('e', 'end'), extra: 1 }], edges: [] },
    { version: 1, nodes: [node('e', 'end')], edges: [edge('e', 'e', 'sometimes')] },
    { version: 1, nodes: [node('e', 'end')], edges: [], extra: true },
  ])('comes back null with definition_invalid issues: %j', (raw) => {
    const parsed = parseDefinition(raw);
    expect(parsed.definition).toBeNull();
    expect(parsed.issues.length).toBeGreaterThan(0);
    expect(parsed.issues.every((i) => i.code === 'definition_invalid')).toBe(true);
  });

  it('keeps a readable draft definition alongside its issues, so work is never thrown away', () => {
    const parsed = parseDefinition({ version: 1, nodes: [node('e', 'end')], edges: [] });
    expect(parsed.definition).not.toBeNull();
    expect(parsed.issues.map((i) => i.code)).toContain('trigger_missing');
  });
});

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

describe('node configuration schemas', () => {
  it('every action parses, with its documented defaults', () => {
    expect(actionConfigSchema.parse(createPaper())).toMatchObject({ values: {}, submit: false });
    expect(actionConfigSchema.parse({ action: 'webhook', url: 'https://erp.example.com/hook' })).toMatchObject({
      method: 'POST',
      headers: {},
      body: '{}',
    });
    expect(actionConfigSchema.safeParse({ action: 'set_field', target: 'trigger_paper', field: 'note', value: 'x' }).success).toBe(true);
    expect(actionConfigSchema.safeParse({ action: 'assign_stage', target: 'created_paper', toUserId: null, toRole: 'cfo' }).success).toBe(true);
    expect(actionConfigSchema.safeParse({ action: 'decide', target: 'trigger_paper', decision: 'return', comment: 'fix it' }).success).toBe(true);
    expect(
      actionConfigSchema.safeParse({ action: 'notify', audience: 'role', role: 'cfo', subjectEn: 's', subjectAr: 's', bodyEn: 'b', bodyAr: 'b' }).success,
    ).toBe(true);
    expect(actionConfigSchema.safeParse({ action: 'start_workflow', workflowId: '11111111-1111-4111-8111-111111111111' }).success).toBe(true);
    expect(actionConfigSchema.safeParse({ action: 'start_workflow', workflowId: 'not-a-uuid' }).success).toBe(false);
    expect(actionConfigSchema.safeParse({ action: 'webhook', url: 'not a url' }).success).toBe(false);
    expect(actionConfigSchema.safeParse({ action: 'decide', target: 'trigger_paper', decision: 'maybe' }).success).toBe(false);
  });

  it('trigger, wait and loop configurations are bounded', () => {
    expect(triggerConfigSchema.safeParse({ type: 'schedule', schedule: { kind: 'every_minutes', minutes: 30 } }).success).toBe(true);
    expect(triggerConfigSchema.safeParse({ type: 'schedule', schedule: { kind: 'daily', time: '09:30' } }).success).toBe(true);
    expect(triggerConfigSchema.safeParse({ type: 'schedule', schedule: { kind: 'daily', time: '24:00' } }).success).toBe(false);
    expect(triggerConfigSchema.safeParse({ type: 'schedule', schedule: { kind: 'every_minutes', minutes: 4 } }).success).toBe(false);
    expect(triggerConfigSchema.safeParse({ type: 'paper_status', statuses: ['PAID'], typeCodes: ['PR'] }).success).toBe(true);
    expect(triggerConfigSchema.safeParse({ type: 'field_changed', field: 'paper.field.payee', condition: null }).success).toBe(true);
    expect(waitConfigSchema.safeParse({ kind: 'duration', seconds: 0 }).success).toBe(true);
    expect(waitConfigSchema.safeParse({ kind: 'until', at: '{{paper.field.due}}' }).success).toBe(true);
    expect(waitConfigSchema.safeParse({ kind: 'duration', seconds: -1 }).success).toBe(false);
    expect(loopConfigSchema.safeParse({ items: 'event.body.lines', maxIterations: 100 }).success).toBe(true);
    expect(loopConfigSchema.safeParse({ items: '', maxIterations: 5 }).success).toBe(false);
  });

  it('field references name a paper column, a form field, the trigger, the event or a run value', () => {
    for (const ref of ['paper.amount', 'paper.field.payee', 'trigger.step', 'event.body.total', 'run.vars.count']) {
      expect(isKnownFieldRef(ref), ref).toBe(true);
    }
    for (const ref of ['paper.invented', 'paper.field.1bad', 'paper.field.', 'trigger.invented', 'event.', 'run.vars.1bad', 'elsewhere.x', '']) {
      expect(isKnownFieldRef(ref), ref).toBe(false);
    }
    expect(templatePaths('{{paper.field.payee}} and {{ paper.amount }} and {{paper.field.payee}}')).toEqual([
      'paper.field.payee',
      'paper.amount',
      'paper.field.payee',
    ]);
    expect(templatePaths('no templates here')).toEqual([]);
    // An empty template names nothing; a malformed path is captured as written and resolves to nothing later.
    expect(templatePaths('{{ }} {{paper..amount}}')).toEqual(['paper..amount']);
  });

  it('collects every form-field key a definition refers to, once', () => {
    const definition = {
      version: 1,
      nodes: [
        node('t', 'trigger', {
          type: 'field_changed',
          condition: {
            op: 'and',
            items: [
              { field: 'paper.field.payee', cmp: 'notEmpty' },
              { op: 'not', item: { field: 'paper.field.region', cmp: 'eq', value: 'north' } },
              { field: 'paper.amount', cmp: 'gt', value: '1' },
            ],
          },
        }),
        node('c', 'condition', { condition: { field: 'paper.field.urgent', cmp: 'eq', value: 'yes' } }),
        node('a', 'action', {
          action: 'create_paper',
          summary: '{{paper.field.payee}} {{paper.amount}}',
          amount: '{{paper.field.total}}',
          currency: '{{paper.currency}}',
          value: '{{paper.field.note}}',
          body: '{"x":"{{paper.field.body_key}}"}',
          comment: '{{paper.field.comment_key}}',
          subjectEn: '{{paper.field.subject_key}}',
          subjectAr: '{{paper.field.subject_key}}',
          bodyEn: '{{paper.field.body_en_key}}',
          bodyAr: '{{paper.field.body_ar_key}}',
          values: { mapped_key: '{{paper.field.source_key}}' },
          field: 'paper.field.target_key',
        }),
        node('w', 'wait', { kind: 'until', at: '{{paper.field.due}}' }),
        node('l', 'loop', { items: 'paper.field.lines', maxIterations: 5 }),
        node('e', 'end'),
      ],
      edges: [],
    } as unknown as AutomationDefinition;
    expect(new Set(referencedFieldKeys(definition))).toEqual(
      new Set([
        'payee',
        'region',
        'urgent',
        'total',
        'note',
        'body_key',
        'comment_key',
        'subject_key',
        'body_en_key',
        'body_ar_key',
        'mapped_key',
        'source_key',
        'target_key',
        'due',
        'lines',
      ]),
    );
    const bare = { version: 1, nodes: [node('t', 'trigger', { type: 'webhook', condition: null }), node('e', 'end')], edges: [] } as unknown as AutomationDefinition;
    expect(referencedFieldKeys(bare)).toEqual([]);
  });

  it('triggerOf answers the trigger and its settings, or null when there is none to read', () => {
    const sound = parseDefinition({
      version: 1,
      nodes: [node('t', 'trigger', { type: 'paper_status', statuses: ['PAID'] }), node('e', 'end')],
      edges: [edge('t', 'e')],
    }).definition!;
    expect(triggerOf(sound)?.node.id).toBe('t');
    expect(triggerOf(sound)?.config).toMatchObject({ type: 'paper_status', statuses: ['PAID'] });
    const none = parseDefinition({ version: 1, nodes: [node('e', 'end')], edges: [] }).definition!;
    expect(triggerOf(none)).toBeNull();
    const unreadable = parseDefinition({
      version: 1,
      nodes: [node('t', 'trigger', { type: 'whenever' }), node('e', 'end')],
      edges: [edge('t', 'e')],
    }).definition!;
    expect(triggerOf(unreadable)).toBeNull();
  });
});

describe('what a run reads and renders', () => {
  const context = {
    paper: { amount: '1,500.00', status: 'IN_REVIEW', fields: { payee: 'Acme', urgent: true, blank: '  ' } },
    trigger: { step: 3 },
    event: { body: { total: 20, nested: { deep: 'x' } } },
    run: { vars: { count: 2 } },
  };

  it('resolves paths through paper fields, the trigger, the event and run values', () => {
    expect(resolvePath(context, 'paper.field.payee')).toBe('Acme');
    expect(resolvePath(context, 'paper.field.missing')).toBeUndefined();
    expect(resolvePath(context, 'trigger.step')).toBe(3);
    expect(resolvePath(context, 'event.body.nested.deep')).toBe('x');
    expect(resolvePath(context, 'run.vars.count')).toBe(2);
    expect(resolvePath(context, 'paper.amount.deeper')).toBeUndefined();
    expect(resolvePath({}, 'paper.field.payee')).toBeUndefined();
    expect(resolvePath({ paper: { fields: undefined } }, 'paper.field.payee')).toBeUndefined();
  });

  it('evaluates every comparison, with missing values never passing', () => {
    expect(evaluateCondition(null, context)).toBe(true);
    expect(evaluateCondition(undefined, context)).toBe(true);
    expect(evaluateCondition({ field: 'paper.amount', cmp: 'gt', value: '1000' }, context)).toBe(true);
    expect(evaluateCondition({ field: 'paper.amount', cmp: 'gte', value: '1500' }, context)).toBe(true);
    expect(evaluateCondition({ field: 'paper.amount', cmp: 'lt', value: '1500' }, context)).toBe(false);
    expect(evaluateCondition({ field: 'paper.amount', cmp: 'lte', value: '1500' }, context)).toBe(true);
    expect(evaluateCondition({ field: 'paper.field.payee', cmp: 'contains', value: 'CM' }, context)).toBe(true);
    expect(evaluateCondition({ field: 'paper.status', cmp: 'in', value: ['PAID', 'in_review'] }, context)).toBe(true);
    expect(evaluateCondition({ field: 'paper.status', cmp: 'in', value: 'PAID, IN_REVIEW' }, context)).toBe(true);
    expect(evaluateCondition({ field: 'paper.status', cmp: 'neq', value: 'PAID' }, context)).toBe(true);
    expect(evaluateCondition({ field: 'paper.field.urgent', cmp: 'eq', value: 'TRUE' }, context)).toBe(true);
    expect(evaluateCondition({ field: 'paper.field.blank', cmp: 'empty' }, context)).toBe(true);
    expect(evaluateCondition({ field: 'paper.field.payee', cmp: 'notEmpty' }, context)).toBe(true);
    expect(evaluateCondition({ field: 'paper.field.missing', cmp: 'notEmpty' }, context)).toBe(false);
    expect(evaluateCondition({ op: 'or', items: [{ field: 'paper.status', cmp: 'eq', value: 'PAID' }, { field: 'trigger.step', cmp: 'eq', value: '3' }] }, context)).toBe(true);
    expect(evaluateCondition({ op: 'not', item: { field: 'paper.status', cmp: 'eq', value: 'PAID' } }, context)).toBe(true);
    expect(evaluateCondition({ field: 'paper.amount', cmp: 'invented' } as never, context)).toBe(false);
  });

  it('renders text, marking and naming what the run does not hold', () => {
    expect(renderText('{{paper.field.payee}} {{trigger.step}} {{paper.field.urgent}} {{paper.missing}}', context)).toBe('Acme 3 true ');
    const marked = renderTextMarking('Amount {{paper.amount}}, secret {{paper.field.secret}}, again {{paper.field.secret}}', context, 'not shared');
    expect(marked.text).toBe('Amount 1,500.00, secret not shared, again not shared');
    expect(marked.missing).toEqual(['secret']);
    expect(renderTextMarking('{{paper.field.payee}}', context, 'not shared')).toEqual({ text: 'Acme', missing: [] });
    expect(droppedTemplateKeys('{"payee":"{{paper.field.payee}}","secret":"{{paper.field.secret}}"}', context)).toEqual(['secret']);
    expect(droppedTemplateKeys('{"payee":"{{paper.field.payee}}"}', context)).toEqual([]);
  });

  it('renders a JSON body with missing keys absent, and says raw when it is not JSON', () => {
    expect(renderJson('{"payee":"{{paper.field.payee}}","secret":"{{paper.field.secret}}","step":{{trigger.step}}}', context)).toEqual({
      payee: 'Acme',
      step: 3,
    });
    expect(renderJson('{"total":"{{event.body.total}}"}', context)).toEqual({ total: '20' });
    expect(renderJson('not json {{paper.field.payee}}', context)).toEqual({ raw: 'not json Acme' });
    expect(renderJson('[1,2]', context)).toEqual({ value: [1, 2] });
    expect(renderJson('5', context)).toEqual({ value: 5 });
    expect(renderJson('null', context)).toEqual({ value: null });
  });
});
