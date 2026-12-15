import { describe, expect, it } from 'vitest';
import { backoffDelayMs, eventDedupeKey, stepIdempotencyKey, AUTOMATION_LIMITS, RETRY_DEFAULTS } from '../../src/domain/automation-policy.js';
import { evaluateCondition, renderText, resolvePath } from '../../src/domain/automation-condition.js';
import { parseDefinition } from '../../src/domain/automation-definition.js';
import { slotOf } from '../../src/application/automation-events.js';
import { FixedWindowLimiter } from '../../src/infrastructure/jobs/fixed-window-limiter.js';

const policy = { maxAttempts: 5, baseMs: 1_000, maxMs: 30_000 };

describe('the retry policy', () => {
  it('doubles the wait and never leaves the jitter band', () => {
    for (let attempt = 1; attempt <= 8; attempt += 1) {
      const step = Math.min(policy.maxMs, policy.baseMs * 2 ** (attempt - 1));
      const low = backoffDelayMs(attempt, policy, () => 0);
      const high = backoffDelayMs(attempt, policy, () => 1);
      expect(low).toBe(Math.round(step * 0.5));
      expect(high).toBe(step);
    }
  });

  it('never waits longer than the cap', () => {
    expect(backoffDelayMs(20, policy, () => 1)).toBe(policy.maxMs);
  });

  it('ships a bounded default', () => {
    expect(RETRY_DEFAULTS.maxAttempts).toBeGreaterThan(1);
    expect(RETRY_DEFAULTS.maxAttempts).toBeLessThanOrEqual(20);
    expect(RETRY_DEFAULTS.baseMs).toBeLessThan(RETRY_DEFAULTS.maxMs);
  });
});

describe('the idempotency keys', () => {
  it('gives one step one key, and a different iteration a different one', () => {
    const base = { workflowId: 'w', eventId: 'e', nodeId: 'n' };
    expect(stepIdempotencyKey({ ...base, loopIndex: 0 })).toBe(stepIdempotencyKey({ ...base, loopIndex: 0 }));
    expect(stepIdempotencyKey({ ...base, loopIndex: 1 })).not.toBe(stepIdempotencyKey({ ...base, loopIndex: 0 }));
  });

  it('gives the same event one dedupe key and a different revision another', () => {
    expect(eventDedupeKey({ type: 'paper_submitted', subject: 'd', revision: 1 })).toBe(eventDedupeKey({ type: 'paper_submitted', subject: 'd', revision: 1 }));
    expect(eventDedupeKey({ type: 'paper_submitted', subject: 'd', revision: 2 })).not.toBe(eventDedupeKey({ type: 'paper_submitted', subject: 'd', revision: 1 }));
  });
});

describe('conditions', () => {
  const context = {
    paper: { amount: '1500.00', status: 'IN_REVIEW', typeCode: 'CDV', fields: { payee: 'Acme', urgent: 'yes' } },
    trigger: { toStatus: 'APPROVED', step: 3 },
    event: { body: { total: 20 } },
  };

  it('reads the paper, its own fields, the trigger and the event', () => {
    expect(resolvePath(context, 'paper.field.payee')).toBe('Acme');
    expect(resolvePath(context, 'trigger.step')).toBe(3);
    expect(resolvePath(context, 'event.body.total')).toBe(20);
    expect(resolvePath(context, 'paper.nothing')).toBeUndefined();
  });

  it('compares numbers as numbers and text as text', () => {
    expect(evaluateCondition({ field: 'paper.amount', cmp: 'gt', value: '1000' }, context)).toBe(true);
    expect(evaluateCondition({ field: 'paper.amount', cmp: 'lt', value: '1000' }, context)).toBe(false);
    expect(evaluateCondition({ field: 'paper.field.payee', cmp: 'eq', value: 'acme' }, context)).toBe(true);
    expect(evaluateCondition({ field: 'paper.field.payee', cmp: 'contains', value: 'CM' }, context)).toBe(true);
    expect(evaluateCondition({ field: 'paper.field.missing', cmp: 'empty' }, context)).toBe(true);
  });

  it('composes with and, or and not', () => {
    const condition = {
      op: 'and' as const,
      items: [
        { field: 'paper.status', cmp: 'eq' as const, value: 'IN_REVIEW' },
        { op: 'not' as const, item: { field: 'paper.typeCode', cmp: 'eq' as const, value: 'PR' } },
      ],
    };
    expect(evaluateCondition(condition, context)).toBe(true);
    expect(evaluateCondition({ op: 'or', items: [condition, { field: 'paper.typeCode', cmp: 'eq', value: 'PR' }] }, context)).toBe(true);
  });

  it('treats a value it cannot read as false, never as a pass', () => {
    expect(evaluateCondition({ field: 'paper.amount', cmp: 'gt', value: 'not a number' }, context)).toBe(false);
    expect(evaluateCondition({ field: 'paper.missing', cmp: 'gt', value: '1' }, context)).toBe(false);
  });

  it('fills a template and leaves an unknown path empty', () => {
    expect(renderText('{{paper.field.payee}} for {{paper.amount}} {{paper.missing}}', context)).toBe('Acme for 1500.00 ');
  });
});

describe('a definition is checked before it can run', () => {
  const node = (id: string, kind: string, config: Record<string, unknown> = {}) => ({ id, kind, labelEn: id, labelAr: id, x: 0, y: 0, config });
  const edge = (from: string, to: string, when: string | null = null) => ({ from, to, when });

  it('accepts a straight path', () => {
    const parsed = parseDefinition({ version: 1, nodes: [node('t', 'trigger', { type: 'webhook' }), node('e', 'end')], edges: [edge('t', 'e')] });
    expect(parsed.issues).toEqual([]);
    expect(parsed.definition).not.toBeNull();
  });

  it('refuses a definition with no trigger', () => {
    const parsed = parseDefinition({ version: 1, nodes: [node('e', 'end')], edges: [] });
    expect(parsed.issues.map((i) => i.code)).toContain('trigger_missing');
  });

  it('refuses a branch that is missing a side', () => {
    const parsed = parseDefinition({
      version: 1,
      nodes: [node('t', 'trigger', { type: 'webhook' }), node('c', 'condition', { condition: { field: 'paper.amount', cmp: 'gt', value: '1' } }), node('e', 'end')],
      edges: [edge('t', 'c'), edge('c', 'e', 'true')],
    });
    expect(parsed.issues.map((i) => i.code)).toContain('branch_incomplete');
  });

  it('refuses a loop that never comes back to its own card', () => {
    const parsed = parseDefinition({
      version: 1,
      nodes: [node('t', 'trigger', { type: 'webhook' }), node('l', 'loop', { items: 'paper.field.lines', maxIterations: 5 }), node('a', 'end')],
      edges: [edge('t', 'l'), edge('l', 'a', 'body'), edge('l', 'a', 'done')],
    });
    expect(parsed.issues.map((i) => i.code)).toContain('loop_unbounded');
  });

  it('refuses a card nobody can reach', () => {
    const parsed = parseDefinition({
      version: 1,
      nodes: [node('t', 'trigger', { type: 'webhook' }), node('e', 'end'), node('x', 'end')],
      edges: [edge('t', 'e')],
    });
    expect(parsed.issues.map((i) => i.code)).toContain('node_unreachable');
  });

  it('bounds a loop at the limit it documents', () => {
    expect(AUTOMATION_LIMITS.maxLoopIterations).toBe(100);
  });
});

describe('schedules', () => {
  it('opens one slot per interval, and one a day for a daily time', () => {
    // Built from local components: a daily schedule opens at the installation's own clock time.
    const at = new Date(2026, 11, 14, 9, 30, 0);
    const every = slotOf({ kind: 'every_minutes', minutes: 30 }, at);
    expect(every).toBe(slotOf({ kind: 'every_minutes', minutes: 30 }, new Date(2026, 11, 14, 9, 45, 0)));
    expect(slotOf({ kind: 'daily', time: '09:30' }, at)).not.toBeNull();
    expect(slotOf({ kind: 'daily', time: '09:31' }, at)).toBeNull();
  });
});

describe('the per-token limit on the public route', () => {
  it('allows up to the limit in a window and refuses the next, then allows again', async () => {
    let now = 0;
    const limiter = new FixedWindowLimiter(2, 60_000, () => now);
    expect(await limiter.allow('a')).toBe(true);
    expect(await limiter.allow('a')).toBe(true);
    expect(await limiter.allow('a')).toBe(false);
    expect(await limiter.allow('b')).toBe(true);
    now = 60_001;
    expect(await limiter.allow('a')).toBe(true);
  });
});
