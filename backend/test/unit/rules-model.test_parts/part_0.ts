import { describe, expect, it } from 'vitest';
import { ACTIONS, CAPABILITY_ACTIONS, isKnownAction, verbOf } from '../../../src/domain/rules/actions.js';
import { type AccessRequest } from '../../../src/domain/rules/evaluate.js';
import type { Rule, RulePrincipal, RuleResource, RuleSubject } from '../../../src/domain/rules/rule.js';
import { CAPABILITIES } from '../../../src/domain/capabilities.js';
import { PAPER_PERMISSION_KINDS } from '../../../src/domain/paper-permissions.js';

export const NOW = '2026-12-14T10:00:00.000Z';

export const SITE_A = '11111111-1111-1111-1111-111111111111';

export const SITE_B = '22222222-2222-2222-2222-222222222222';

export const DEPT_A = '33333333-3333-3333-3333-333333333333';

export const person = (over: Partial<RulePrincipal> = {}): RulePrincipal => ({
  id: 'user-1',
  roles: ['standard_user'],
  siteIds: [SITE_A],
  departmentId: DEPT_A,
  ...over,
});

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

export const request = (over: Partial<AccessRequest> = {}): AccessRequest => ({ action: 'documents.pay', now: NOW, ...over });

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
