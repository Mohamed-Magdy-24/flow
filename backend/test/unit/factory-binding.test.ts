import { describe, expect, it } from 'vitest';
import type { Principal } from '../../src/domain/authorization.js';
import {
  boundConnectionUsableBy,
  isPersonalLink,
  mappingMatchesConnection,
  mayUseBoundConnection,
  paperMatchesConnection,
  shareMatchesConnection,
  transferDecision,
} from '../../src/domain/factory-binding.js';
import { personRule, rulesForRoles } from './support/rules.js';

const BNF = 'bnf';
const RNF = 'rnf';

const principal = (roles: string[], siteIds: string[]): Principal => ({
  id: 'p',
  roles,
  siteIds,
  departmentId: null,
  managedDepartmentIds: [],
  roleFlags: { allSites: roles.includes('cfo'), siteWideView: false, topApprover: false , skipsApproval: false },
  rules: [
    ...rulesForRoles(roles),
    ...siteIds.map((siteId) => personRule('p', { action: 'factory.access', kind: 'factory', siteId })),
  ],
});

describe('factory personal-link binding', () => {
  it('a BNF-bound connection serves BNF papers only', () => {
    expect(paperMatchesConnection(BNF, BNF)).toBe(true);
    expect(paperMatchesConnection(BNF, RNF)).toBe(false);
    expect(paperMatchesConnection(BNF, null)).toBe(false);
    expect(paperMatchesConnection(null, RNF)).toBe(true);
  });

  it('a mapping on a bound connection cannot name the other factory, and a bound connection cannot be shared at all', () => {
    expect(mappingMatchesConnection(BNF, RNF)).toBe(false);
    expect(mappingMatchesConnection(BNF, BNF)).toBe(true);
    expect(mappingMatchesConnection(BNF, null)).toBe(true);
    // Personal link: no subject kind opens it, not even its own factory.
    expect(shareMatchesConnection(BNF)).toBe(false);
    expect(shareMatchesConnection(null)).toBe(true);
    expect(isPersonalLink(BNF)).toBe(true);
    expect(isPersonalLink(null)).toBe(false);
  });

  it('only the owner uses a bound connection, and only while they reach its factory', () => {
    const owner = principal(['accountant'], [BNF]);
    const colleague = { ...principal(['accountant'], [BNF]), id: 'q' };
    expect(boundConnectionUsableBy(owner, 'p', BNF)).toBe(true);
    expect(boundConnectionUsableBy(colleague, 'p', BNF)).toBe(false);
    expect(boundConnectionUsableBy(principal(['accountant'], [RNF]), 'p', BNF)).toBe(false);
    // Even cross-factory reach does not open another person's link.
    expect(boundConnectionUsableBy({ ...principal(['cfo'], [BNF]), id: 'q' }, 'p', BNF)).toBe(false);
    expect(boundConnectionUsableBy(colleague, 'p', null)).toBe(true);
  });

  it('only an account reaching the factory may use its bound connection', () => {
    expect(mayUseBoundConnection(principal(['accountant'], [BNF]), BNF)).toBe(true);
    expect(mayUseBoundConnection(principal(['accountant'], [RNF]), BNF)).toBe(false);
    expect(mayUseBoundConnection(principal(['accountant'], [RNF]), null)).toBe(true);
    // Cross-factory reach is effective access for binding their own links to either factory.
    expect(mayUseBoundConnection(principal(['cfo'], [BNF]), RNF)).toBe(true);
  });

});

describe('paper transfer decision', () => {
  it('the recorded holder hands on; a stranger does not', () => {
    expect(transferDecision({ actorId: 'a', holderUserId: 'a', managerOverride: false }))
      .toEqual({ allowed: true, override: false, reason: 'holder' });
    expect(transferDecision({ actorId: 'b', holderUserId: 'a', managerOverride: false }).allowed).toBe(false);
  });

  it('a manager moving another person\u2019s paper is an override, said out loud', () => {
    expect(transferDecision({ actorId: 'm', holderUserId: 'a', managerOverride: true }))
      .toEqual({ allowed: true, override: true, reason: 'override' });
  });

  it('an unrecorded holder does not deadlock the first recording', () => {
    expect(transferDecision({ actorId: 'b', holderUserId: null, managerOverride: false }))
      .toEqual({ allowed: true, override: false, reason: 'unrecorded' });
  });
});
