import { describe, expect, it } from 'vitest';
import { droppedTemplateKeys, evaluateCondition, renderJson, renderText, renderTextMarking, resolvePath } from '../../../src/domain/automation-condition.js';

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
