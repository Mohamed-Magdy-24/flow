import { describe, expect, it } from 'vitest';
import type { Principal } from '../../src/domain/authorization.js';
import { personRule } from './support/rules.js';
import {
  DEFAULT_SITE_RIGHTS,
  PAPER_PERMISSION,
  PAPER_PERMISSION_KINDS,
  directionOf,
  holdsPaperRight,
  normaliseGrants,
  type PaperGrant,
} from '../../src/domain/paper-permissions.js';

const BNF = '11111111-1111-4111-8111-111111111111';
const RNF = '22222222-2222-4222-8222-222222222222';

const ME = '33333333-3333-4333-8333-333333333333';

const principal = (paperPermissions: readonly PaperGrant[]): Principal => ({
  id: ME,
  roles: [],
  siteIds: [BNF],
  departmentId: null,
  managedDepartmentIds: [],
  rules: paperPermissions.map((g) =>
    personRule(ME, {
      action: g.permission,
      kind: g.counterpartSiteId === null ? 'factory' : 'route',
      siteId: g.siteId,
      counterpartSiteId: g.counterpartSiteId,
    }),
  ),
});

describe('paper rights', () => {
  it('holds a right at one factory only where it was granted', () => {
    const p = principal([{ permission: PAPER_PERMISSION.create, siteId: BNF, counterpartSiteId: null }]);
    expect(holdsPaperRight(p, PAPER_PERMISSION.create, BNF)).toBe(true);
    expect(holdsPaperRight(p, PAPER_PERMISSION.create, RNF)).toBe(false);
  });

  it('holds a send right on the route it names, and the way back is a separate right', () => {
    const p = principal([{ permission: PAPER_PERMISSION.send, siteId: BNF, counterpartSiteId: RNF }]);
    expect(holdsPaperRight(p, PAPER_PERMISSION.send, BNF, RNF)).toBe(true);
    expect(holdsPaperRight(p, PAPER_PERMISSION.send, RNF, BNF)).toBe(false);
    // A send right is never a receive right: the far end decides who signs for the paper.
    expect(holdsPaperRight(p, PAPER_PERMISSION.receive, RNF)).toBe(false);
  });

  it('grants nothing to an account with no rights at all', () => {
    const p = principal([]);
    for (const kind of PAPER_PERMISSION_KINDS) expect(holdsPaperRight(p, kind.code as never, BNF, kind.direction === 'route' ? RNF : null)).toBe(false);
  });

  it('reads the direction of a kind from the catalog', () => {
    expect(directionOf(PAPER_PERMISSION.create)).toBe('site');
    expect(directionOf(PAPER_PERMISSION.send)).toBe('route');
    expect(directionOf('papers.nonsense')).toBeNull();
  });

  it('keeps the catalog unique and ordered, and defaults a granted factory to creating and printing', () => {
    const codes = PAPER_PERMISSION_KINDS.map((k) => k.code);
    expect(new Set(codes).size).toBe(codes.length);
    const positions = PAPER_PERMISSION_KINDS.map((k) => k.position);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(DEFAULT_SITE_RIGHTS).toEqual([PAPER_PERMISSION.create, PAPER_PERMISSION.print]);
    for (const kind of DEFAULT_SITE_RIGHTS) expect(directionOf(kind)).toBe('site');
  });
});

describe('submitted rights', () => {
  it('accepts a site right and a route right', () => {
    expect(normaliseGrants([
      { permission: PAPER_PERMISSION.print, siteId: BNF },
      { permission: PAPER_PERMISSION.send, siteId: BNF, counterpartSiteId: RNF },
    ])).toEqual([
      { permission: PAPER_PERMISSION.print, siteId: BNF, counterpartSiteId: null },
      { permission: PAPER_PERMISSION.send, siteId: BNF, counterpartSiteId: RNF },
    ]);
  });

  it('drops a right named twice', () => {
    expect(normaliseGrants([
      { permission: PAPER_PERMISSION.receive, siteId: BNF },
      { permission: PAPER_PERMISSION.receive, siteId: BNF, counterpartSiteId: null },
    ])).toHaveLength(1);
  });

  it('refuses a right the catalog does not know', () => {
    expect(() => normaliseGrants([{ permission: 'papers.approve', siteId: BNF }])).toThrow(/Unknown paper permission/);
  });

  it('refuses a destination on a right held at one factory', () => {
    expect(() => normaliseGrants([{ permission: PAPER_PERMISSION.create, siteId: BNF, counterpartSiteId: RNF }])).toThrow(/held at one factory/);
  });

  it('refuses a send with no factory to send to', () => {
    expect(() => normaliseGrants([{ permission: PAPER_PERMISSION.send, siteId: BNF }])).toThrow(/factory the paper goes to/);
  });

  it('refuses a route to the factory the paper is already at', () => {
    expect(() => normaliseGrants([{ permission: PAPER_PERMISSION.send, siteId: BNF, counterpartSiteId: BNF }])).toThrow(/already at/);
  });
});
