import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CAPABILITIES, can, capabilityMap, defaultRolesOf } from '../../../src/domain/capabilities.js';
import { type Principal } from '../../../src/domain/authorization.js';
import { type PaperGrant } from '../../../src/domain/paper-permissions.js';
import { RuleRepository } from '../../../src/infrastructure/repositories/rule-repository.js';
import { startHarness, type Harness } from '../harness.js';

export interface LegacyOverride {
  readonly key: string;
  readonly effect: 'allow' | 'deny';
  readonly siteId: string | null;
  readonly departmentId: string | null;
}

export interface LegacyPrincipal {
  readonly id: string;
  readonly roles: readonly string[];
  readonly siteIds: readonly string[];
  readonly departmentId: string | null;
  readonly managedDepartmentIds: readonly string[];
  readonly capabilityOverrides: readonly LegacyOverride[];
  readonly paperPermissions: readonly PaperGrant[];
}

export function legacyCan(p: LegacyPrincipal, key: string, siteId?: string): boolean {
  const ovs = p.capabilityOverrides.filter((o) => o.key === key);
  const scoped = siteId !== undefined ? ovs.find((o) => o.siteId === siteId) : undefined;
  const effect = (scoped ?? ovs.find((o) => o.siteId === null))?.effect;
  if (effect === 'deny') return false;
  if (effect === 'allow') return true;
  return capabilityMap.get(key)?.everyone === true || defaultRolesOf(key as never).some((r) => p.roles.includes(r));
}

export function legacyHasSiteAccess(p: LegacyPrincipal, siteId: string): boolean {
  return legacyCan(p, 'visibility.otherFactories', siteId) || p.siteIds.includes(siteId);
}

export function legacyVisibleSiteIds(p: LegacyPrincipal): readonly string[] | 'all' {
  if (legacyCan(p, 'visibility.otherFactories')) return 'all';
  const extra = p.capabilityOverrides.filter((o) => o.key === 'visibility.otherFactories' && o.effect === 'allow' && o.siteId !== null).map((o) => o.siteId as string);
  return [...new Set([...p.siteIds, ...extra])];
}

export function legacyVisibleDepartmentIds(p: LegacyPrincipal): readonly string[] {
  const own = legacyCan(p, 'departments.viewOwn') ? p.managedDepartmentIds : [];
  const granted = p.capabilityOverrides.filter((o) => o.key === 'departments.viewSpecific' && o.effect === 'allow' && o.departmentId).map((o) => o.departmentId as string);
  const denied = new Set(p.capabilityOverrides.filter((o) => o.key === 'departments.viewSpecific' && o.effect === 'deny' && o.departmentId).map((o) => o.departmentId as string));
  return [...new Set([...own, ...granted])].filter((d) => !denied.has(d));
}

export function legacyHoldsPaperRight(p: LegacyPrincipal, permission: string, siteId: string, counterpartSiteId: string | null = null): boolean {
  return p.paperPermissions.some((g) => g.permission === permission && g.siteId === siteId && (g.counterpartSiteId ?? null) === counterpartSiteId);
}

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const rules: { value: RuleRepository } = { value: undefined as unknown as RuleRepository };

export const f1: { value: string } = { value: undefined as unknown as string };

export const f2: { value: string } = { value: undefined as unknown as string };

export const d1: { value: string } = { value: undefined as unknown as string };

export const d2: { value: string } = { value: undefined as unknown as string };

export const at = (): string => new Date().toISOString();

export const GLOBAL = '00000000-0000-0000-0000-000000000000';

export async function loadRulesFor(p: Principal) {
  return rules.value.loadFor(h.value.pool, p);
}

export async function bothShapes(key: string): Promise<{ live: Principal; legacy: LegacyPrincipal }> {
  const id = h.value.ids[key];
  if (!id) throw new Error(`no seeded account ${key}`);
  const live = await h.value.services.users.loadPrincipal(h.value.pool, id);
  if (!live) throw new Error(`no principal for ${key}`);
  return { live, legacy: await legacyOf(live) };
}

export async function legacyOf(live: Principal): Promise<LegacyPrincipal> {
  const ov = await h.value.pool.query(`SELECT capability, effect, site_id, department_id FROM user_capabilities WHERE user_id = $1 AND (expires_at IS NULL OR expires_at > now())`, [live.id]);
  const paper = await h.value.pool.query('SELECT permission, site_id, counterpart_site_id FROM paper_permissions WHERE user_id = $1', [live.id]);
  return {
    id: live.id,
    roles: live.roles,
    siteIds: live.siteIds,
    departmentId: live.departmentId,
    managedDepartmentIds: live.managedDepartmentIds,
    capabilityOverrides: ov.rows.map((x) => ({ key: x.capability, effect: x.effect, siteId: x.site_id === GLOBAL ? null : x.site_id, departmentId: x.department_id === GLOBAL ? null : x.department_id })),
    paperPermissions: paper.rows.map((x) => ({ permission: x.permission, siteId: x.site_id, counterpartSiteId: x.counterpart_site_id ?? null })),
  };
}

export async function setOverrides(userId: string, rows: { key: string; effect: 'allow' | 'deny'; siteId?: string | null; departmentId?: string | null; expiresAt?: string | null }[]) {
  await h.value.pool.query('DELETE FROM user_capabilities WHERE user_id = $1', [userId]);
  for (const row of rows) {
    await h.value.pool.query(
      `INSERT INTO user_capabilities (user_id, capability, effect, site_id, department_id, expires_at, set_by)
       VALUES ($1, $2, $3, $4, $5, $6, $1)`,
      [userId, row.key, row.effect, row.siteId ?? GLOBAL, row.departmentId ?? GLOBAL, row.expiresAt ?? null],
    );
  }
}

beforeAll(async () => {
  h.value = await startHarness();
  rules.value = new RuleRepository();
  f1.value = h.value.sites.F1;
  f2.value = h.value.sites.F2;
  const depts = await h.value.pool.query('SELECT id FROM departments ORDER BY name_en');
  if (depts.rows.length < 2) throw new Error('the demo seed should create two departments');
  d1.value = depts.rows[0].id;
  d2.value = depts.rows[1].id;
}, 120_000);

afterAll(async () => {
  await h.value?.stop();
});

describe('the migration writes today\'s behaviour as rules', () => {
  it('gives every capability a rule for each position role that holds it, and for everyone where it does', async () => {
    const stored = await rules.value.listAll(h.value.pool);
    // The catalog's own rules: one per role that holds a capability, and one for everyone where it
    // applies. A rule on one person - a grant on a paper type, a factory, a paper right - is a grant,
    // not a catalog entry, and is not in this set.
    const capabilityRules = stored.filter((r) => r.subject.kind !== 'person' && r.resource.kind !== 'step' && CAPABILITIES.some((c) => c.key === r.action));
    // A capability held by nobody on purpose still needs a rule, so its refusal can name one.
    const CLOSED_BY_DEFAULT = ['documents.editAfterSubmit'];
    const expected = CAPABILITIES.flatMap((c) => [
      ...(c.everyone || CLOSED_BY_DEFAULT.includes(c.key) ? [`cap:${c.key}:everyone`] : []),
      ...c.roles.map((role) => `cap:${c.key}:role:${role}`),
    ]).sort();
    expect(capabilityRules.map((r) => r.code).sort()).toEqual(expected);
  });

  it('writes every account its factory assignment and its paper rights as rules', async () => {
    const userSites = await h.value.pool.query('SELECT user_id, site_id FROM user_sites');
    const factoryRules = await h.value.pool.query(`SELECT code FROM access_rules WHERE action = 'factory.access'`);
    expect(factoryRules.rows.length).toBe(userSites.rows.length);
    for (const row of userSites.rows) expect(factoryRules.rows.map((r) => r.code)).toContain(`factory:${row.user_id}:${row.site_id}`);
    const paper = await h.value.pool.query('SELECT user_id, permission, site_id, counterpart_site_id FROM paper_permissions');
    const paperRules = await h.value.pool.query(`SELECT code FROM access_rules WHERE action LIKE 'papers.%'`);
    expect(paperRules.rows.length).toBe(paper.rows.length);
  });
});

describe('equivalence: every role, every capability', () => {
  it('returns exactly what the check it replaced returns, for every position role and both factories', async () => {
    const catalogue = (await h.value.pool.query<{ code: string }>('SELECT code FROM roles WHERE active ORDER BY sort_order, code')).rows.map((r) => r.code);
    for (const role of catalogue) {
      const base: Principal = { id: randomUUID(), roles: [role], siteIds: [], departmentId: null, managedDepartmentIds: [], rules: [] };
      const live: Principal = { ...base, rules: await loadRulesFor(base) };
      const legacy: LegacyPrincipal = { ...base, capabilityOverrides: [], paperPermissions: [] };
      for (const capability of CAPABILITIES) {
        for (const siteId of [undefined, f1.value, f2.value]) {
          expect(can(live, capability.key as never, siteId), `${role} ${capability.key} ${siteId ?? 'anywhere'}`).toBe(legacyCan(legacy, capability.key, siteId));
        }
      }
    }
  });

  it('holds for every seeded account, with its own roles, factories and grants', async () => {
    for (const key of Object.keys(h.value.ids)) {
      const { live, legacy } = await bothShapes(key);
      for (const capability of CAPABILITIES) {
        for (const siteId of [undefined, f1.value, f2.value]) {
          expect(can(live, capability.key as never, siteId), `${key} ${capability.key} ${siteId ?? 'anywhere'}`).toBe(legacyCan(legacy, capability.key, siteId));
        }
      }
    }
  });
});
