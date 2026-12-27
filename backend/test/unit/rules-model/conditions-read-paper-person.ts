import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { conditionHolds, conditionTerms, type Condition } from '../../../src/domain/rules/condition.js';
import { evaluateRules } from '../../../src/domain/rules/evaluate.js';
import { automationBody } from '../../../src/domain/rules/fields.js';
import { resourceMatches, subjectMatches } from '../../../src/domain/rules/rule.js';
import { person, DEPT_A, NOW, SITE_B, subject, SITE_A, resource, rule } from './action-catalog.js';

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

export function paper(over: { amount?: number | null; status?: string; departmentId?: string | null } = {}) {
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
    const offenders = files(join(__dirname, '../../../src'))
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
