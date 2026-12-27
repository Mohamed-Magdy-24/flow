import { describe, expect, it } from 'vitest';
import { type Condition } from '../../../src/domain/rules/condition.js';
import { evaluateRules, explainDecision, refusalOf } from '../../../src/domain/rules/evaluate.js';
import type { ResourceRequest } from '../../../src/domain/rules/rule.js';
import { compareRules, isLive } from '../../../src/domain/rules/rule.js';
import { rule, subject, person, request, SITE_A, DEPT_A, resource } from './action-catalog.js';
import { paper } from './conditions-read-paper-person.js';

describe('specificity and precedence, the one documented order', () => {
  it('a rule on a person beats a rule on a role', () => {
    const rules = [
      rule({ code: 'role-allow', action: 'documents.pay', subject: subject({ kind: 'role', roleCode: 'treasury_officer' }) }),
      rule({ code: 'person-deny', action: 'documents.pay', subject: subject({ kind: 'person', userId: 'user-1' }), effect: 'deny' }),
    ];
    const d = evaluateRules(person({ roles: ['treasury_officer'] }), request(), rules);
    expect(d.allowed).toBe(false);
    expect(d.decidedBy?.code).toBe('person-deny');
  });

  it('a rule on a role beats a rule on a department, a department beats a factory, a factory beats everyone', () => {
    const chain = [
      rule({ code: 'everyone', action: 'documents.cancel', effect: 'deny' }),
      rule({ code: 'factory', action: 'documents.cancel', subject: subject({ kind: 'factory', siteId: SITE_A }), effect: 'allow' }),
      rule({ code: 'department', action: 'documents.cancel', subject: subject({ kind: 'department', departmentId: DEPT_A }), effect: 'deny' }),
      rule({ code: 'role', action: 'documents.cancel', subject: subject({ kind: 'role', roleCode: 'cfo' }), effect: 'allow' }),
    ];
    expect(evaluateRules(person({ roles: ['cfo'] }), request({ action: 'documents.cancel' }), chain).decidedBy?.code).toBe('role');
    expect(evaluateRules(person(), request({ action: 'documents.cancel' }), chain).decidedBy?.code).toBe('department');
    expect(evaluateRules(person({ departmentId: null }), request({ action: 'documents.cancel' }), chain).decidedBy?.code).toBe('factory');
    expect(evaluateRules(person({ siteIds: [], departmentId: null }), request({ action: 'documents.cancel' }), chain).decidedBy?.code).toBe('everyone');
  });

  it('a deny beats an allow at the same level', () => {
    const rules = [
      rule({ code: 'a-allow', action: 'documents.pay', subject: subject({ kind: 'role', roleCode: 'treasury_officer' }) }),
      rule({ code: 'b-deny', action: 'documents.pay', subject: subject({ kind: 'role', roleCode: 'treasury_officer' }), effect: 'deny' }),
    ];
    const d = evaluateRules(person({ roles: ['treasury_officer'] }), request(), rules);
    expect(d.allowed).toBe(false);
    expect(d.decidedBy?.code).toBe('b-deny');
  });

  it('a rule with a condition beats one without, at the same level', () => {
    const rules = [
      rule({ code: 'plain-allow', action: 'documents.approve', subject: subject({ kind: 'role', roleCode: 'cfo' }) }),
      rule({
        code: 'conditional-deny',
        action: 'documents.approve',
        subject: subject({ kind: 'role', roleCode: 'cfo' }),
        condition: { fact: 'paper.amount', op: 'gt', value: 50000 },
        effect: 'deny',
      }),
    ];
    const over = evaluateRules(person({ roles: ['cfo'] }), request({ action: 'documents.approve', paper: paper({ amount: 70000 }) }), rules);
    expect(over.allowed).toBe(false);
    expect(over.decidedBy?.code).toBe('conditional-deny');
    const under = evaluateRules(person({ roles: ['cfo'] }), request({ action: 'documents.approve', paper: paper({ amount: 1000 }) }), rules);
    expect(under.allowed).toBe(true);
    expect(under.decidedBy?.code).toBe('plain-allow');
  });

  it('more conditions beat fewer at the same level', () => {
    const two: Condition = { all: [{ fact: 'paper.status', op: 'eq', value: 'STAGE_3' }, { fact: 'paper.amount', op: 'lte', value: 100 }] };
    const one: Condition = { fact: 'paper.status', op: 'eq', value: 'STAGE_3' };
    const rules = [
      rule({ code: 'one', action: 'documents.approve', condition: one }),
      rule({ code: 'two', action: 'documents.approve', condition: two, effect: 'deny' }),
    ];
    const d = evaluateRules(person(), request({ action: 'documents.approve', paper: paper({ status: 'STAGE_3', amount: 50 }) }), rules);
    expect(d.decidedBy?.code).toBe('two');
  });

  it('a narrower resource beats a wider one: field, then paper, then document type, then factory, then everything', () => {
    const rules = [
      rule({ code: 'all', action: 'documents.viewAmount', effect: 'deny' }),
      rule({ code: 'factory', action: 'documents.viewAmount', resource: resource({ kind: 'factory', siteId: SITE_A }) }),
      rule({ code: 'type', action: 'documents.viewAmount', resource: resource({ kind: 'documentType', documentTypeId: 'type-1' }) }),
      rule({ code: 'paper', action: 'documents.viewAmount', resource: resource({ kind: 'paper', paperId: 'paper-1' }), effect: 'deny' }),
      rule({ code: 'field', action: 'documents.viewAmount', resource: resource({ kind: 'field', name: 'amount' }) }),
    ];
    const res: ResourceRequest = { siteId: SITE_A, documentTypeId: 'type-1', paperId: 'paper-1', name: 'amount' };
    expect(evaluateRules(person(), request({ action: 'documents.viewAmount', resource: res }), rules).decidedBy?.code).toBe('field');
    expect(evaluateRules(person(), request({ action: 'documents.viewAmount', resource: { ...res, name: 'note' } }), rules).decidedBy?.code).toBe('paper');
    expect(evaluateRules(person(), request({ action: 'documents.viewAmount', resource: { siteId: SITE_A, documentTypeId: 'type-1' } }), rules).decidedBy?.code).toBe('type');
    expect(evaluateRules(person(), request({ action: 'documents.viewAmount', resource: { siteId: SITE_A } }), rules).decidedBy?.code).toBe('factory');
    expect(evaluateRules(person(), request({ action: 'documents.viewAmount' }), rules).decidedBy?.code).toBe('all');
  });

  it('an exact action beats a rule that covers every action', () => {
    const rules = [
      rule({ code: 'wildcard', action: '*', effect: 'deny' }),
      rule({ code: 'exact', action: 'documents.view', effect: 'allow' }),
    ];
    expect(evaluateRules(person(), request({ action: 'documents.view' }), rules).decidedBy?.code).toBe('exact');
  });

  it('resolves two otherwise equal rules the same way every time: priority, then code', () => {
    const a = rule({ code: 'z-last', action: 'documents.view' });
    const b = rule({ code: 'a-first', action: 'documents.view', effect: 'deny' });
    const c = rule({ code: 'p-low', action: 'documents.view', priority: -5 });
    const sorted = [a, b, c].sort(compareRules).map((r) => r.code);
    expect(sorted).toEqual(['a-first', 'p-low', 'z-last']);
    const again = [c, a, b].sort(compareRules).map((r) => r.code);
    expect(again).toEqual(sorted);
  });
});

describe('nothing gets through without a rule', () => {
  it('refuses when no rule matches, and says so', () => {
    const d = evaluateRules(person(), request(), []);
    expect(d.allowed).toBe(false);
    expect(d.reason).toBe('no-matching-rule');
    expect(d.decidedBy).toBeNull();
    expect(refusalOf(d)).toEqual({ reason: 'no-matching-rule', ruleCode: null });
  });

  it('names the rule that refused a person', () => {
    const d = evaluateRules(person(), request(), [
      rule({ code: 'cap:documents.pay:role:treasury_officer', action: 'documents.pay', subject: subject({ kind: 'role', roleCode: 'treasury_officer' }) }),
    ]);
    expect(d.allowed).toBe(false);
    expect(refusalOf(d).ruleCode).toBeNull();
    const denied = evaluateRules(person(), request(), [
      rule({ code: 'override:user-1:documents.pay:all:-:deny', action: 'documents.pay', subject: subject({ kind: 'person', userId: 'user-1' }), effect: 'deny' }),
    ]);
    expect(refusalOf(denied)).toEqual({ reason: 'rule', ruleCode: 'override:user-1:documents.pay:all:-:deny' });
  });
});

describe('every evaluation is explainable', () => {
  it('returns the rules that applied, in the order they applied, with the deciding one marked', () => {
    const rules = [
      rule({ code: 'everyone-allow', action: 'documents.view' }),
      rule({ code: 'role-allow', action: 'documents.view', subject: subject({ kind: 'role', roleCode: 'cfo' }) }),
      rule({ code: 'person-deny', action: 'documents.view', subject: subject({ kind: 'person', userId: 'user-1' }), effect: 'deny' }),
      rule({ code: 'other-action', action: 'documents.pay' }),
    ];
    const d = evaluateRules(person({ roles: ['cfo'] }), request({ action: 'documents.view' }), rules);
    const lines = explainDecision(d);
    expect(lines.map((l) => l.code)).toEqual(['person-deny', 'role-allow', 'everyone-allow']);
    expect(lines.map((l) => l.decided)).toEqual([true, false, false]);
    expect(lines[0]).toMatchObject({ effect: 'deny', action: 'documents.view' });
    expect(lines[0]?.subject.kind).toBe('person');
    expect(lines[0]?.resource.kind).toBe('global');
  });

  it('shows a rule that had expired as expired, not as a rule that applied', () => {
    const expired = rule({ code: 'delegated', action: 'documents.approve', expiresAt: '2026-12-14T09:59:59.000Z' });
    const d = evaluateRules(person(), request({ action: 'documents.approve' }), [expired]);
    expect(d.allowed).toBe(false);
    expect(d.hits).toEqual([]);
    expect(d.expired.map((r) => r.code)).toEqual(['delegated']);
  });
});

describe('time and expiry', () => {
  it('a rule stops applying the moment it expires', () => {
    const r = rule({ code: 'window', action: 'documents.approve', expiresAt: '2026-12-14T12:00:00.000Z' });
    expect(evaluateRules(person(), request({ action: 'documents.approve', now: '2026-12-14T11:59:59.999Z' }), [r]).allowed).toBe(true);
    expect(evaluateRules(person(), request({ action: 'documents.approve', now: '2026-12-14T12:00:00.000Z' }), [r]).allowed).toBe(false);
    expect(isLive(r, '2026-12-14T12:00:00.000Z')).toBe(false);
  });

  it('reads the time in a condition', () => {
    const r = rule({ code: 'business-hours', action: 'documents.approve', condition: { fact: 'now', op: 'lt', value: '2026-12-14T17:00:00.000Z' } });
    expect(evaluateRules(person(), request({ action: 'documents.approve', now: '2026-12-14T16:00:00.000Z' }), [r]).allowed).toBe(true);
    expect(evaluateRules(person(), request({ action: 'documents.approve', now: '2026-12-14T18:00:00.000Z' }), [r]).allowed).toBe(false);
  });
});
