import { CAPABILITIES } from '../../../src/domain/capabilities.js';
import type { Principal } from '../../../src/domain/authorization.js';
import type { ResourceKind, Rule, RuleEffect } from '../../../src/domain/rules/rule.js';

export interface RuleInput {
  readonly action: string;
  readonly effect?: RuleEffect;
  readonly kind?: ResourceKind;
  readonly siteId?: string | null;
  readonly departmentId?: string | null;
  readonly stepId?: string | null;
  readonly counterpartSiteId?: string | null;
  readonly hardDeny?: boolean;
  readonly expiresAt?: string | null;
}

let counter = 0;

/** A rule on the person, the shape the access screens write. */
export function personRule(userId: string, input: RuleInput): Rule {
  counter += 1;
  return {
    id: `rule-${counter}`,
    code: `test:${input.action}:${counter}`,
    subject: { kind: 'person', userId, roleCode: null, siteId: null, departmentId: null },
    action: input.action,
    resource: {
      kind: input.kind ?? 'global',
      siteId: input.siteId ?? null,
      departmentId: input.departmentId ?? null,
      documentTypeId: null,
      stepId: input.stepId ?? null,
      paperId: null,
      name: null,
      counterpartSiteId: input.counterpartSiteId ?? null,
    },
    condition: null,
    effect: input.effect ?? 'allow',
    hardDeny: input.hardDeny ?? false,
    priority: 0,
    expiresAt: input.expiresAt ?? null,
    origin: 'generated',
    note: null,
  };
}

/** A principal carrying the rules a screen would have written for it. */
export function principalWith(over: Partial<Principal> & { roles: Principal['roles'] }, rules: readonly Rule[] = []): Principal {
  return { id: 'p', siteIds: ['s1'], departmentId: null, managedDepartmentIds: [], ...over, rules };
}

let catalogCache: Rule[] | null = null;

/** The rules migration 066 writes for the capability catalog: one per role, and one on everyone. */
export function catalogRules(): Rule[] {
  if (catalogCache) return catalogCache;
  const out: Rule[] = [];
  for (const capability of CAPABILITIES) {
    if (capability.everyone) {
      out.push({
        id: `cap:${capability.key}:everyone`,
        code: `cap:${capability.key}:everyone`,
        subject: { kind: 'everyone', userId: null, roleCode: null, siteId: null, departmentId: null },
        action: capability.key,
        resource: { kind: 'global', siteId: null, departmentId: null, documentTypeId: null, stepId: null, paperId: null, name: null, counterpartSiteId: null },
        condition: null,
        effect: 'allow',
        hardDeny: false,
        priority: 0,
        expiresAt: null,
        origin: 'generated',
        note: null,
      });
    }
    for (const role of capability.roles) {
      out.push({
        id: `cap:${capability.key}:role:${role}`,
        code: `cap:${capability.key}:role:${role}`,
        subject: { kind: 'role', userId: null, roleCode: role, siteId: null, departmentId: null },
        action: capability.key,
        resource: { kind: 'global', siteId: null, departmentId: null, documentTypeId: null, stepId: null, paperId: null, name: null, counterpartSiteId: null },
        condition: null,
        effect: 'allow',
        hardDeny: false,
        priority: 0,
        expiresAt: null,
        origin: 'generated',
        note: null,
      });
    }
  }
  catalogCache = out;
  return out;
}

/** The rules an account with these roles and no grants holds: the catalog's defaults only. */
export function rulesForRoles(roles: readonly string[]): Rule[] {
  return catalogRules().filter((r) => r.subject.kind === 'everyone' || (r.subject.roleCode !== null && roles.includes(r.subject.roleCode)));
}
