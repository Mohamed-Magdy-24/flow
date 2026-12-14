import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACTIONS, CAPABILITY_ACTIONS, isKnownAction, verbOf } from '../../src/domain/rules/actions.js';
import { conditionHolds, conditionTerms, type Condition } from '../../src/domain/rules/condition.js';
import { evaluateRules, explainDecision, refusalOf, type AccessRequest } from '../../src/domain/rules/evaluate.js';
import { automationBody } from '../../src/domain/rules/fields.js';
import type { ResourceRequest, Rule, RulePrincipal, RuleResource, RuleSubject } from '../../src/domain/rules/rule.js';
import { compareRules, isLive, resourceMatches, subjectMatches } from '../../src/domain/rules/rule.js';
import { CAPABILITIES } from '../../src/domain/capabilities.js';
import { PAPER_PERMISSION_KINDS } from '../../src/domain/paper-permissions.js';

const NOW = '2026-12-14T10:00:00.000Z';
const SITE_A = '11111111-1111-1111-1111-111111111111';
const SITE_B = '22222222-2222-2222-2222-222222222222';
const DEPT_A = '33333333-3333-3333-3333-333333333333';

const person = (over: Partial<RulePrincipal> = {}): RulePrincipal => ({
  id: 'user-1',
  roles: ['standard_user'],
  siteIds: [SITE_A],
  departmentId: DEPT_A,
  ...over,
});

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

const request = (over: Partial<AccessRequest> = {}): AccessRequest => ({ action: 'documents.pay', now: NOW, ...over });

describe('the action catalog', () => {
  it('names an action for every capability the product already checks', () => {
    for (const key of CAPABILITY_ACTIONS) expect(isKnownAction(key), key).toBe(true);
  });

  it('names an action for every paper right the access screen grants', () => {
    for (const kind of PAPER_PERMISSION_KINDS) expect(isKnownAction(kind.code), kind.code).toBe(true);
  });

  it('covers the catalog exactly once, with no duplicate codes', () => {
    const codes = ACTIONS.map((a) => a.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of CAPABILITIES) expect(codes).toContain(c.key);
  });

  it('gives every action a verb from the closed list, and refuses an action it does not know', () => {
    for (const action of ACTIONS) expect(action.verb.length).toBeGreaterThan(0);
    expect(() => verbOf('documents.invent')).toThrow(/Unknown action/);
  });

  it('covers the field-level and person-level verbs the rules engine adds', () => {
    for (const code of ['documents.viewField', 'documents.editField', 'documents.viewAmount', 'documents.viewPerson', 'access.rules.manage']) {
      expect(isKnownAction(code), code).toBe(true);
    }
  });
});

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

describe('conditions read the paper and the person', () => {
  const facts = { person: person(), paper: paper({ amount: 12000, status: 'STAGE_2', departmentId: DEPT_A }), now: NOW };

  it('compares an amount', () => {
    expect(conditionHolds({ fact: 'paper.amount', op: 'gt', value: 10000 }, facts)).toBe(true);
    expect(conditionHolds({ fact: 'paper.amount', op: 'lte', value: 10000 }, facts)).toBe(false);
  });

  it('compares the paper status, department and type', () => {
    expect(conditionHolds({ fact: 'paper.status', op: 'eq', value: 'STAGE_2' }, facts)).toBe(true);
    expect(conditionHolds({ fact: 'paper.status', op: 'in', value: ['STAGE_1', 'STAGE_2'] }, facts)).toBe(true);
    expect(conditionHolds({ fact: 'paper.department', op: 'eq', value: DEPT_A }, facts)).toBe(true);
  });

  it("reads the person's own attributes", () => {
    expect(conditionHolds({ fact: 'person.role', op: 'in', value: ['standard_user'] }, facts)).toBe(true);
    expect(conditionHolds({ fact: 'person.department', op: 'eq', value: DEPT_A }, facts)).toBe(true);
    expect(conditionHolds({ fact: 'person.factory', op: 'eq', value: SITE_B }, facts)).toBe(false);
  });

  it('treats a paper fact as absent when there is no paper', () => {
    expect(conditionHolds({ fact: 'paper.amount', op: 'gt', value: 0 }, { ...facts, paper: null })).toBe(false);
    expect(conditionHolds({ fact: 'paper.amount', op: 'isNull' }, { ...facts, paper: null })).toBe(true);
  });

  it('combines conditions with all and any, and counts the terms for specificity', () => {
    const both: Condition = { all: [{ fact: 'paper.amount', op: 'gt', value: 1 }, { fact: 'paper.status', op: 'eq', value: 'STAGE_2' }] };
    const either: Condition = { any: [{ fact: 'paper.amount', op: 'gt', value: 99999 }, { fact: 'paper.status', op: 'eq', value: 'STAGE_2' }] };
    expect(conditionHolds(both, facts)).toBe(true);
    expect(conditionHolds(either, facts)).toBe(true);
    expect(conditionTerms(both)).toBe(2);
    expect(conditionTerms(either)).toBe(2);
    expect(conditionTerms(null)).toBe(0);
  });
});

describe('subjects and resources match only what they name', () => {
  it('matches a subject only for the people it is about', () => {
    expect(subjectMatches(subject({ kind: 'person', userId: 'user-1' }), person())).toBe(true);
    expect(subjectMatches(subject({ kind: 'person', userId: 'user-2' }), person())).toBe(false);
    expect(subjectMatches(subject({ kind: 'role', roleCode: 'cfo' }), person())).toBe(false);
    expect(subjectMatches(subject({ kind: 'department', departmentId: DEPT_A }), person())).toBe(true);
    expect(subjectMatches(subject({ kind: 'factory', siteId: SITE_A }), person())).toBe(true);
    expect(subjectMatches(subject({ kind: 'factory', siteId: SITE_B }), person())).toBe(false);
    expect(subjectMatches(subject({ kind: 'everyone' }), person())).toBe(true);
  });

  it('never applies a scoped resource to a request that names nothing', () => {
    expect(resourceMatches(resource({ kind: 'factory', siteId: SITE_A }), {}, person())).toBe(false);
    expect(resourceMatches(resource({ kind: 'ownFactories' }), {}, person())).toBe(false);
    expect(resourceMatches(resource({ kind: 'global' }), {}, person())).toBe(true);
  });

  it('applies the own-factories and own-department scopes to the person asking', () => {
    expect(resourceMatches(resource({ kind: 'ownFactories' }), { siteId: SITE_A }, person())).toBe(true);
    expect(resourceMatches(resource({ kind: 'ownFactories' }), { siteId: SITE_B }, person())).toBe(false);
    expect(resourceMatches(resource({ kind: 'ownDepartment' }), { departmentId: DEPT_A }, person())).toBe(true);
    expect(resourceMatches(resource({ kind: 'ownDepartment' }), { departmentId: 'other' }, person())).toBe(false);
  });

  it('matches a route only from the factory it names to the factory it names', () => {
    const route = resource({ kind: 'route', siteId: SITE_A, counterpartSiteId: SITE_B });
    expect(resourceMatches(route, { siteId: SITE_A, counterpartSiteId: SITE_B }, person())).toBe(true);
    expect(resourceMatches(route, { siteId: SITE_A, counterpartSiteId: SITE_A }, person())).toBe(false);
    expect(resourceMatches(route, { siteId: SITE_B, counterpartSiteId: SITE_A }, person())).toBe(false);
  });
});

function paper(over: { amount?: number | null; status?: string; departmentId?: string | null } = {}) {
  return {
    id: 'paper-1',
    siteId: SITE_A,
    departmentId: over.departmentId === undefined ? DEPT_A : over.departmentId,
    documentTypeId: 'type-1',
    status: over.status ?? 'STAGE_2',
    creatorId: 'creator-1',
    amount: over.amount === undefined ? 1000 : over.amount,
    stepNo: 2,
  };
}

describe('the one check that had no single meaning', () => {
  it('no code asks can() about departments.viewSpecific, which is a per-department question now', () => {
    // With grants for several departments the old check read whichever row came back first.
    // Department access is read department by department (visibleDepartmentIds, and a rule on the
    // department), so no call site may ask the unscoped question.
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? files(path) : path.endsWith('.ts') ? [path] : [];
      });
    const offenders = files(join(__dirname, '../../src'))
      .filter((path) => /can\(\s*[A-Za-z_.!]+\s*,\s*'departments\.viewSpecific'/.test(readFileSync(path, 'utf8')))
      .map((path) => path.slice(path.indexOf('/src/')));
    expect(offenders).toEqual([]);
  });
});

describe('the automation body carries only what the person may see', () => {
  it('removes a hidden amount and a hidden field wherever they sit in the payload', () => {
    const payload = {
      event: 'stage.approved',
      document: { id: 'd1', amount: '100.00', payload: { payee: 'Acme', purpose: 'x' } },
      amount: '100.00',
      fields: { payee: 'Acme', purpose: 'x' },
    };
    const body = automationBody(payload, { visibleFields: new Set(['purpose']), amountVisible: false });
    expect(body.amount).toBeUndefined();
    expect((body.document as { amount?: string }).amount).toBeUndefined();
    expect((body.document as { payload: Record<string, unknown> }).payload).toEqual({ purpose: 'x' });
    expect(body.fields).toEqual({ purpose: 'x' });
    expect(body.event).toBe('stage.approved');
  });

  it('leaves the payload alone when the person may see the amount and every field', () => {
    const payload = { document: { id: 'd1', amount: '5.00', payload: { payee: 'Acme' } } };
    const body = automationBody(payload, { visibleFields: new Set(['payee']), amountVisible: true });
    expect(body).toEqual(payload);
  });
});

describe('a rule about one stage of a cycle', () => {
  it('matches only that stage, and beats a rule about the paper type it belongs to', () => {
    const who = person();
    const stage = resource({ kind: 'step', stepId: 'step-3' });
    const type = resource({ kind: 'documentType', documentTypeId: 'type-pr' });

    // The stage rule is the one that answers when the paper is at that stage.
    expect(resourceMatches(stage, { stepId: 'step-3' }, who)).toBe(true);
    expect(resourceMatches(stage, { stepId: 'step-4' }, who)).toBe(false);
    expect(resourceMatches(stage, { documentTypeId: 'type-pr' }, who)).toBe(false);

    // A stage is narrower than the paper type, so an allow on the stage outranks a deny on the type.
    const onStage = rule({ code: 'step:allow', action: 'documents.approve', resource: stage, effect: 'allow' });
    const onType = rule({ code: 'type:deny', action: 'documents.approve', resource: type, effect: 'deny' });
    const decision = evaluateRules(who, { action: 'documents.approve', resource: { stepId: 'step-3', documentTypeId: 'type-pr' }, now: NOW }, [onType, onStage]);
    expect(decision.allowed).toBe(true);
    expect(decision.decidedBy?.resource.kind).toBe('step');

    // A deny that has to bite whatever stage the paper is at is a hard deny, and it is checked first.
    const hard = rule({ code: 'type:hard', action: 'documents.approve', resource: type, effect: 'deny', hardDeny: true });
    expect(evaluateRules(who, { action: 'documents.approve', resource: { stepId: 'step-3', documentTypeId: 'type-pr' }, now: NOW }, [hard, onStage]).allowed).toBe(false);
  });
});
