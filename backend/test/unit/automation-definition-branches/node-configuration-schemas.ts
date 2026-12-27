import { describe, expect, it } from 'vitest';
import { actionConfigSchema, isKnownFieldRef, loopConfigSchema, parseDefinition, referencedFieldKeys, templatePaths, triggerConfigSchema, triggerOf, waitConfigSchema, type AutomationDefinition } from '../../../src/domain/automation-definition.js';
import { createPaper, node, edge } from './definition-whose-shape-cannot-read.js';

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
