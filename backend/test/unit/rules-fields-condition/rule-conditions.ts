import { describe, expect, it } from 'vitest';
import { CAPABILITIES } from '../../../src/domain/capabilities.js';
import { conditionHolds, conditionSchema, conditionTerms, type Condition, type ConditionContext } from '../../../src/domain/rules/condition.js';
import { assertCapabilityCoverage } from '../../../src/domain/rules/coverage.js';
import { DEPT, SITE, OTHER_SITE } from './field-visibility-under-rules.js';

export const ctx = (over: Partial<ConditionContext> = {}): ConditionContext => ({
  person: { id: 'user-1', roles: ['cfo', 'standard_user'], departmentId: DEPT, siteIds: [SITE] },
  paper: {
    id: 'paper-1',
    siteId: SITE,
    departmentId: DEPT,
    documentTypeId: 'type-1',
    status: 'STAGE_2',
    creatorId: 'user-9',
    amount: 1500,
    stepNo: 2,
  },
  now: '2026-12-14T10:00:00.000Z',
  ...over,
});

describe('rule conditions', () => {
  it.each([
    [{ fact: 'paper.amount', op: 'eq', value: 1500 }, true],
    [{ fact: 'paper.amount', op: 'eq', value: '1500' }, true],
    [{ fact: 'paper.amount', op: 'neq', value: 1500 }, false],
    [{ fact: 'paper.amount', op: 'lt', value: 2000 }, true],
    [{ fact: 'paper.amount', op: 'lte', value: 1500 }, true],
    [{ fact: 'paper.amount', op: 'gt', value: 1500 }, false],
    [{ fact: 'paper.amount', op: 'gte', value: 1500 }, true],
    [{ fact: 'paper.amount', op: 'in', value: [100, 1500] }, true],
    [{ fact: 'paper.amount', op: 'notIn', value: [100, 200] }, true],
    [{ fact: 'paper.type', op: 'eq', value: 'type-1' }, true],
    [{ fact: 'paper.department', op: 'eq', value: DEPT }, true],
    [{ fact: 'paper.factory', op: 'eq', value: SITE }, true],
    [{ fact: 'paper.status', op: 'in', value: ['STAGE_1', 'STAGE_2'] }, true],
    [{ fact: 'paper.creator', op: 'neq', value: 'user-1' }, true],
    [{ fact: 'paper.step', op: 'gte', value: 2 }, true],
    [{ fact: 'person.id', op: 'eq', value: 'user-1' }, true],
    [{ fact: 'person.role', op: 'eq', value: 'cfo' }, true],
    [{ fact: 'person.role', op: 'neq', value: 'cfo' }, false],
    [{ fact: 'person.role', op: 'in', value: ['gm', 'standard_user'] }, true],
    [{ fact: 'person.role', op: 'notIn', value: ['gm', 'treasury_officer'] }, true],
    [{ fact: 'person.department', op: 'eq', value: DEPT }, true],
    [{ fact: 'person.factory', op: 'eq', value: SITE }, true],
    [{ fact: 'person.factory', op: 'eq', value: OTHER_SITE }, false],
    [{ fact: 'now', op: 'lt', value: '2026-12-15T00:00:00.000Z' }, true],
    [{ fact: 'now', op: 'gt', value: '2026-12-14T09:00:00.000Z' }, true],
    [{ fact: 'paper.status', op: 'lt', value: 'STAGE_3' }, true],
    [{ fact: 'paper.status', op: 'gt', value: 'STAGE_10' }, true],
    [{ fact: 'paper.amount', op: 'notNull' }, true],
    [{ fact: 'paper.amount', op: 'isNull' }, false],
  ] as [Condition, boolean][])('condition %j holds as %s', (condition, expected) => {
    expect(conditionHolds(condition, ctx())).toBe(expected);
  });

  it('a missing fact is null, and no comparison against it passes', () => {
    const noPaper = ctx({ paper: null });
    expect(conditionHolds({ fact: 'paper.amount', op: 'isNull' }, noPaper)).toBe(true);
    expect(conditionHolds({ fact: 'paper.amount', op: 'notNull' }, noPaper)).toBe(false);
    expect(conditionHolds({ fact: 'paper.amount', op: 'eq', value: 0 }, noPaper)).toBe(false);
    expect(conditionHolds({ fact: 'paper.status', op: 'neq', value: 'STAGE_1' }, noPaper)).toBe(false);
    const noRoles = ctx({ person: { id: 'user-1', roles: [], departmentId: null, siteIds: [] } });
    expect(conditionHolds({ fact: 'person.role', op: 'isNull' }, noRoles)).toBe(true);
    expect(conditionHolds({ fact: 'person.department', op: 'isNull' }, noRoles)).toBe(true);
    expect(conditionHolds({ fact: 'person.factory', op: 'notNull' }, noRoles)).toBe(false);
  });

  it('an unreadable comparison is false, never a pass', () => {
    expect(conditionHolds({ fact: 'paper.amount', op: 'gt', value: 'not a number' }, ctx())).toBe(false);
    expect(conditionHolds({ fact: 'paper.amount', op: 'eq', value: '  ' }, ctx())).toBe(false);
    expect(conditionHolds({ fact: 'paper.status', op: 'gt', value: 5 }, ctx())).toBe(false);
    // A leaf stored without its value (a shape the schema refuses) still cannot pass.
    expect(conditionHolds({ fact: 'paper.amount', op: 'eq' } as Condition, ctx())).toBe(false);
  });

  it('composes with all and any, nested, and counts its terms', () => {
    const condition: Condition = {
      all: [
        { fact: 'paper.status', op: 'eq', value: 'STAGE_2' },
        { any: [{ fact: 'person.role', op: 'eq', value: 'gm' }, { fact: 'person.role', op: 'eq', value: 'cfo' }] },
      ],
    };
    expect(conditionHolds(condition, ctx())).toBe(true);
    expect(conditionHolds({ any: [{ fact: 'paper.status', op: 'eq', value: 'PAID' }] }, ctx())).toBe(false);
    expect(conditionTerms(null)).toBe(0);
    expect(conditionTerms({ fact: 'paper.amount', op: 'gt', value: 1 })).toBe(1);
    expect(conditionTerms(condition)).toBe(3);
    expect(conditionTerms({ any: [condition, { fact: 'now', op: 'notNull' }] })).toBe(4);
  });

  it('the stored shape refuses a value where none belongs and a scalar where a list belongs', () => {
    expect(conditionSchema.safeParse({ fact: 'paper.amount', op: 'gt', value: 5 }).success).toBe(true);
    expect(conditionSchema.safeParse({ fact: 'paper.amount', op: 'isNull' }).success).toBe(true);
    expect(conditionSchema.safeParse({ all: [{ fact: 'now', op: 'notNull' }] }).success).toBe(true);
    expect(conditionSchema.safeParse({ fact: 'paper.amount', op: 'isNull', value: 5 }).success).toBe(false);
    expect(conditionSchema.safeParse({ fact: 'paper.amount', op: 'eq' }).success).toBe(false);
    expect(conditionSchema.safeParse({ fact: 'paper.status', op: 'in', value: 'STAGE_1' }).success).toBe(false);
    expect(conditionSchema.safeParse({ fact: 'paper.status', op: 'in', value: [] }).success).toBe(false);
    expect(conditionSchema.safeParse({ fact: 'paper.invented', op: 'eq', value: 1 }).success).toBe(false);
    expect(conditionSchema.safeParse({ fact: 'paper.amount', op: 'contains', value: 1 }).success).toBe(false);
    expect(conditionSchema.safeParse({ fact: 'paper.amount', op: 'eq', value: 1, extra: true }).success).toBe(false);
    expect(conditionSchema.safeParse({ all: [] }).success).toBe(false);
    expect(conditionSchema.safeParse({ any: [{ fact: 'now', op: 'notNull' }], extra: 1 }).success).toBe(false);
  });
});

describe('the capability coverage boot check', () => {
  const poolWith = (actions: readonly string[]) => ({ query: async () => ({ rows: actions.map((action) => ({ action })) }) }) as never;
  const every = CAPABILITIES.map((c) => c.key as string);

  it('passes when every capability has a rule, wildcard included', async () => {
    await expect(assertCapabilityCoverage(poolWith([...every, '*']))).resolves.toBeUndefined();
  });

  it('refuses to start naming one missing capability, in the singular', async () => {
    await expect(assertCapabilityCoverage(poolWith(every.filter((k) => k !== 'documents.pay')))).rejects.toThrow(
      /no rule exists for 1 capability: documents\.pay/,
    );
  });

  it('refuses to start naming several missing and several unknown, together', async () => {
    const actions = [...every.filter((k) => k !== 'documents.pay' && k !== 'archive.view'), 'documents.invented', 'archive.invented'];
    const failure = await assertCapabilityCoverage(poolWith(actions)).catch((e: unknown) => e);
    expect((failure as Error).message).toContain('no rule exists for 2 capabilities');
    expect((failure as Error).message).toContain('2 actions the catalog does not know');
    expect((failure as Error).message).toContain('will not start');
  });

  it('names one unknown action in the singular', async () => {
    await expect(assertCapabilityCoverage(poolWith([...every, 'documents.invented']))).rejects.toThrow(
      /a rule names 1 action the catalog does not know: documents\.invented/,
    );
  });
});
