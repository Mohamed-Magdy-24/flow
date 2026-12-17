import { describe, expect, it } from 'vitest';
import type { Principal } from '../../src/domain/authorization.js';
import { can, canOnDocumentType, canOnStage, capabilityRefusal, defaultRolesOf, stageDecision } from '../../src/domain/capabilities.js';
import { CAPABILITIES } from '../../src/domain/capabilities.js';
import { conditionHolds, conditionSchema, conditionTerms, type Condition, type ConditionContext } from '../../src/domain/rules/condition.js';
import { assertCapabilityCoverage } from '../../src/domain/rules/coverage.js';
import {
  assertFieldsEditable,
  automationBody,
  fieldEditRefusal,
  fieldsLeftOut,
  mayEditField,
  mayReadThroughAutomation,
  maySeeAmount,
  visibleFieldKeys,
  visiblePayload,
  type FieldScope,
} from '../../src/domain/rules/fields.js';
import type { Rule, RuleResource, RuleSubject } from '../../src/domain/rules/rule.js';

/**
 * The field-level rules and the condition language, exercised directly: these
 * decide what a person is shown, so a hidden field must be absent, a refusal
 * must name its rule, and a condition on a missing fact must never pass.
 */

const SITE = '11111111-1111-1111-1111-111111111111';
const OTHER_SITE = '22222222-2222-2222-2222-222222222222';
const DEPT = '33333333-3333-3333-3333-333333333333';

const subject = (over: Partial<RuleSubject> = {}): RuleSubject => ({
  kind: 'everyone',
  userId: null,
  roleCode: null,
  siteId: null,
  departmentId: null,
  ...over,
});

const resource = (over: Partial<RuleResource> = {}): RuleResource => ({
  kind: 'global',
  siteId: null,
  departmentId: null,
  documentTypeId: null,
  stepId: null,
  paperId: null,
  name: null,
  counterpartSiteId: null,
  ...over,
});

function rule(over: Partial<Rule> & { code: string; action: string }): Rule {
  return {
    id: over.code,
    subject: subject(),
    resource: resource(),
    condition: null,
    effect: 'allow',
    hardDeny: false,
    priority: 0,
    expiresAt: null,
    origin: 'manual',
    note: null,
    ...over,
  };
}

const principal = (rules: readonly Rule[], over: Partial<Principal> = {}): Principal => ({
  id: 'user-1',
  roles: ['standard_user'],
  siteIds: [SITE],
  departmentId: DEPT,
  managedDepartmentIds: [],
  rules,
  ...over,
});

const scope: FieldScope = { siteId: SITE, departmentId: DEPT, documentTypeId: 'type-1', paperId: 'paper-1' };

describe('field visibility under the rules', () => {
  const viewAllButSecret = principal([
    rule({ code: 'view-fields', action: 'documents.viewField' }),
    rule({
      code: 'hide-secret',
      action: 'documents.viewField',
      resource: resource({ kind: 'field', name: 'secret_note' }),
      effect: 'deny',
    }),
  ]);

  it('shows every field a rule allows and withholds the one a narrower rule denies', () => {
    expect([...visibleFieldKeys(viewAllButSecret, scope, ['payee', 'secret_note', 'amount'])]).toEqual(['payee', 'amount']);
    expect(fieldsLeftOut(viewAllButSecret, scope, ['secret_note', 'payee', 'secret_note'])).toEqual(['secret_note']);
  });

  it('withholds everything when no rule allows it, and names the gaps sorted', () => {
    const nobody = principal([]);
    expect(visibleFieldKeys(nobody, scope, ['payee']).size).toBe(0);
    expect(fieldsLeftOut(nobody, scope, ['zeta', 'alpha', 'zeta'])).toEqual(['alpha', 'zeta']);
    expect(visiblePayload(nobody, scope, { payee: 'Acme' })).toEqual({});
  });

  it('removes hidden keys from the payload instead of blanking them, and keeps null null', () => {
    expect(visiblePayload(viewAllButSecret, scope, { payee: 'Acme', secret_note: 'hidden', amount: 10 })).toEqual({
      payee: 'Acme',
      amount: 10,
    });
    expect(visiblePayload(viewAllButSecret, scope, null)).toBeNull();
  });

  it('reads a condition on the paper it is shown, so a big amount hides the field', () => {
    const conditional = principal([
      rule({ code: 'view-fields', action: 'documents.viewField' }),
      rule({
        code: 'hide-big-secret',
        action: 'documents.viewField',
        resource: resource({ kind: 'field', name: 'secret_note' }),
        condition: { fact: 'paper.amount', op: 'gt', value: 50_000 },
        effect: 'deny',
      }),
    ]);
    const paper = {
      id: 'paper-1',
      siteId: SITE,
      departmentId: DEPT,
      documentTypeId: 'type-1',
      status: 'STAGE_1',
      creatorId: 'user-9',
      amount: 10,
      stepNo: 1,
    };
    expect(visibleFieldKeys(conditional, { ...scope, paper }, ['secret_note']).has('secret_note')).toBe(true);
    expect(visibleFieldKeys(conditional, { ...scope, paper: { ...paper, amount: 60_000 } }, ['secret_note']).has('secret_note')).toBe(false);
    // Without the paper facts the conditional deny cannot match: callers must carry them.
    expect(visibleFieldKeys(conditional, scope, ['secret_note']).has('secret_note')).toBe(true);
  });

  it('answers the amount, automation-read and edit questions from their own actions', () => {
    const p = principal([
      rule({ code: 'see-amount', action: 'documents.viewAmount' }),
      rule({ code: 'edit-fields', action: 'documents.editField' }),
      rule({
        code: 'lock-amount',
        action: 'documents.editField',
        resource: resource({ kind: 'field', name: 'amount' }),
        effect: 'deny',
      }),
    ]);
    expect(maySeeAmount(p, scope)).toBe(true);
    expect(mayReadThroughAutomation(p, scope)).toBe(false);
    expect(mayEditField(p, scope, 'payee')).toBe(true);
    expect(mayEditField(p, scope, 'amount')).toBe(false);
    expect(fieldEditRefusal(p, scope, 'payee')).toBeNull();
    const refusal = fieldEditRefusal(p, scope, 'amount');
    expect(refusal).toMatchObject({ code: 'forbidden', httpStatus: 403, rule: 'lock-amount', ruleReason: 'rule' });
    expect(refusal?.message).toContain("'amount'");
    expect(() => assertFieldsEditable(p, scope, ['payee', 'note'])).not.toThrow();
    expect(() => assertFieldsEditable(p, scope, ['payee', 'amount'])).toThrow(/'amount' cannot be set/);
  });

  it('a refusal with no matching rule says so and names no rule', () => {
    const refusal = fieldEditRefusal(principal([]), scope, 'payee');
    expect(refusal).toMatchObject({ code: 'forbidden', ruleReason: 'no-matching-rule' });
    expect(refusal?.rule).toBeUndefined();
  });

  it('strips hidden fields and a hidden amount out of an automation body, wherever they sit', () => {
    const body = {
      id: 'paper-1',
      amount: 500,
      fields: { payee: 'Acme', secret_note: 'hidden' },
      document: { amount: 500, payload: { payee: 'Acme', secret_note: 'hidden' }, note: 'kept' },
      tags: ['a', 'b'],
      nothing: null,
    };
    expect(automationBody(body, { visibleFields: new Set(['payee']), amountVisible: false })).toEqual({
      id: 'paper-1',
      fields: { payee: 'Acme' },
      document: { payload: { payee: 'Acme' }, note: 'kept' },
      tags: ['a', 'b'],
      nothing: null,
    });
    expect(automationBody(body, { visibleFields: new Set(['payee', 'secret_note']), amountVisible: true })).toEqual(body);
    // A fields value that is not an object is carried as it is, not invented into one.
    expect(automationBody({ fields: 'raw', payload: [1, 2] }, { visibleFields: new Set(), amountVisible: true })).toEqual({
      fields: 'raw',
      payload: [1, 2],
    });
  });
});

const ctx = (over: Partial<ConditionContext> = {}): ConditionContext => ({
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

describe('capability questions that name their scope', () => {
  const paper = {
    siteId: SITE,
    documentTypeId: 'type-1',
    id: 'paper-1',
    departmentId: DEPT,
    status: 'STAGE_2',
    creatorId: 'user-9',
    amount: 100,
    stepNo: 2,
  };

  it('a factory grant answers for that factory only', () => {
    const p = principal([rule({ code: 'pay-here', action: 'documents.pay', resource: resource({ kind: 'factory', siteId: SITE }) })]);
    expect(can(p, 'documents.pay', SITE)).toBe(true);
    expect(can(p, 'documents.pay', OTHER_SITE)).toBe(false);
    expect(can(p, 'documents.pay')).toBe(false);
  });

  it('a type grant must name the type; a general allow is not a grant on any type', () => {
    const general = principal([rule({ code: 'create', action: 'documents.create' })]);
    expect(canOnDocumentType(general, 'documents.create', 'type-1')).toBe(false);
    const typed = principal([
      rule({ code: 'create-type', action: 'documents.create', resource: resource({ kind: 'documentType', documentTypeId: 'type-1' }) }),
    ]);
    expect(canOnDocumentType(typed, 'documents.create', 'type-1')).toBe(true);
    expect(canOnDocumentType(typed, 'documents.create', 'type-2')).toBe(false);
    const denied = principal([
      rule({
        code: 'create-type-deny',
        action: 'documents.create',
        resource: resource({ kind: 'documentType', documentTypeId: 'type-1' }),
        effect: 'deny',
      }),
    ]);
    expect(canOnDocumentType(denied, 'documents.create', 'type-1')).toBe(false);
  });

  it('a stage grant must name the stage, the type or the paper', () => {
    const general = principal([rule({ code: 'approve', action: 'documents.approve' })]);
    expect(canOnStage(general, 'documents.approve', 'step-1', paper)).toBe(false);
    const staged = principal([
      rule({ code: 'approve-step', action: 'documents.approve', resource: resource({ kind: 'step', stepId: 'step-1' }) }),
    ]);
    expect(canOnStage(staged, 'documents.approve', 'step-1', paper)).toBe(true);
    expect(canOnStage(staged, 'documents.approve', 'step-2', paper)).toBe(false);
    expect(stageDecision(staged, 'documents.approve', 'step-1', paper).decidedBy?.code).toBe('approve-step');
    const typed = principal([
      rule({ code: 'approve-type', action: 'documents.approve', resource: resource({ kind: 'documentType', documentTypeId: 'type-1' }) }),
    ]);
    expect(canOnStage(typed, 'documents.approve', 'step-9', paper)).toBe(true);
    const onPaper = principal([
      rule({ code: 'approve-paper', action: 'documents.approve', resource: resource({ kind: 'paper', paperId: 'paper-1' }) }),
    ]);
    expect(canOnStage(onPaper, 'documents.approve', 'step-9', paper)).toBe(true);
    expect(canOnStage(onPaper, 'documents.approve', 'step-9', { ...paper, id: 'paper-2' })).toBe(false);
  });

  it('the refusal names the deciding rule, and default roles come from the catalog', () => {
    const p = principal([rule({ code: 'no-pay', action: 'documents.pay', effect: 'deny' })]);
    expect(capabilityRefusal(p, 'documents.pay', 'You may not pay')).toMatchObject({
      code: 'forbidden',
      message: 'You may not pay',
      rule: 'no-pay',
      ruleReason: 'rule',
    });
    expect(capabilityRefusal(principal([]), 'documents.pay', 'You may not pay')).toMatchObject({ ruleReason: 'no-matching-rule' });
    expect(defaultRolesOf('documents.pay').length).toBeGreaterThan(0);
    expect(() => defaultRolesOf('documents.invented' as never)).toThrow(/Unknown capability/);
  });
});
