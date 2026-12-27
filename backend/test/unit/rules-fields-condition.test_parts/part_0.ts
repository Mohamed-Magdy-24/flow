import { describe, expect, it } from 'vitest';
import type { Principal } from '../../../src/domain/authorization.js';
import { assertFieldsEditable, automationBody, fieldEditRefusal, fieldsLeftOut, mayEditField, mayReadThroughAutomation, maySeeAmount, visibleFieldKeys, visiblePayload, type FieldScope } from '../../../src/domain/rules/fields.js';
import type { Rule, RuleResource, RuleSubject } from '../../../src/domain/rules/rule.js';

export const SITE = '11111111-1111-1111-1111-111111111111';

export const OTHER_SITE = '22222222-2222-2222-2222-222222222222';

export const DEPT = '33333333-3333-3333-3333-333333333333';

export const subject = (over: Partial<RuleSubject> = {}): RuleSubject => ({
  kind: 'everyone',
  userId: null,
  roleCode: null,
  siteId: null,
  departmentId: null,
  ...over,
});

export const resource = (over: Partial<RuleResource> = {}): RuleResource => ({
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

export function rule(over: Partial<Rule> & { code: string; action: string }): Rule {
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

export const principal = (rules: readonly Rule[], over: Partial<Principal> = {}): Principal => ({
  id: 'user-1',
  roles: ['standard_user'],
  siteIds: [SITE],
  departmentId: DEPT,
  managedDepartmentIds: [],
  rules,
  ...over,
});

export const scope: FieldScope = { siteId: SITE, departmentId: DEPT, documentTypeId: 'type-1', paperId: 'paper-1' };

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
