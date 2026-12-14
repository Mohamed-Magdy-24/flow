import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CAPABILITIES, can } from '../../src/domain/capabilities.js';
import { hasSiteAccess, visibleDepartmentIds, type Principal } from '../../src/domain/authorization.js';
import { PAPER_PERMISSION_KINDS, holdsPaperRight, type PaperPermissionKey } from '../../src/domain/paper-permissions.js';
import { ALL_ROLES } from '../../src/domain/roles.js';
import { evaluateRules } from '../../src/domain/rules/evaluate.js';
import { RuleRepository } from '../../src/infrastructure/repositories/rule-repository.js';
import { startHarness, type Harness } from './harness.js';

/**
 * The day the rules engine lands it must decide exactly what the checks it replaces decided.
 * These tests read the rules the migration wrote into a real installation and compare them, one
 * by one, with the checks the product makes today: every role against every capability, every
 * shape of per-person override, every paper right and every factory.
 *
 * When the old checks are removed, this file keeps the expectations they encoded.
 */
let h: Harness;
let rules: RuleRepository;
let f1: string;
let f2: string;
let d1: string;
let d2: string;

const at = (): string => new Date().toISOString();

async function loadRulesFor(p: Principal) {
  return rules.loadFor(h.pool, p);
}

/** What the rules engine says, for one action at one factory (or anywhere when no factory is named). */
async function engineAllows(p: Principal, action: string, siteId?: string, now = at()): Promise<boolean> {
  const loaded = await loadRulesFor(p);
  return evaluateRules(p, { action, resource: siteId ? { siteId } : {}, now }, loaded).allowed;
}

async function principalOf(key: string): Promise<Principal> {
  const id = h.ids[key];
  if (!id) throw new Error(`no seeded account ${key}`);
  const p = await h.services.users.loadPrincipal(h.pool, id);
  if (!p) throw new Error(`no principal for ${key}`);
  return p;
}

async function setOverrides(userId: string, rows: { key: string; effect: 'allow' | 'deny'; siteId?: string | null; departmentId?: string | null; expiresAt?: string | null }[]) {
  await h.pool.query('DELETE FROM user_capabilities WHERE user_id = $1', [userId]);
  for (const row of rows) {
    await h.pool.query(
      `INSERT INTO user_capabilities (user_id, capability, effect, site_id, department_id, expires_at, set_by)
       VALUES ($1, $2, $3, $4, $5, $6, $1)`,
      [userId, row.key, row.effect, row.siteId ?? '00000000-0000-0000-0000-000000000000', row.departmentId ?? '00000000-0000-0000-0000-000000000000', row.expiresAt ?? null],
    );
  }
}

const rolePrincipal = (role: string): Principal => ({
  id: randomUUID(),
  roles: [role as never],
  siteIds: [],
  departmentId: null,
  managedDepartmentIds: [],
});

beforeAll(async () => {
  h = await startHarness();
  rules = new RuleRepository();
  f1 = h.sites.F1;
  f2 = h.sites.F2;
  const depts = await h.pool.query('SELECT id FROM departments ORDER BY name_en');
  if (depts.rows.length < 2) throw new Error('the demo seed should create two departments');
  d1 = depts.rows[0].id;
  d2 = depts.rows[1].id;
}, 120_000);

afterAll(async () => {
  await h?.stop();
});

describe('the migration writes today\'s behaviour as rules', () => {
  it('gives every capability a rule for each position role that holds it, and for everyone where it does', async () => {
    const stored = await rules.listAll(h.pool);
    const capabilityRules = stored.filter((r) => CAPABILITIES.some((c) => c.key === r.action));
    const expected = CAPABILITIES.flatMap((c) => [
      ...(c.everyone ? [`cap:${c.key}:everyone`] : []),
      ...c.roles.map((role) => `cap:${c.key}:role:${role}`),
    ]).sort();
    expect(capabilityRules.map((r) => r.code).sort()).toEqual(expected);
  });

  it('writes every account its factory assignment and its paper rights as rules', async () => {
    const userSites = await h.pool.query('SELECT user_id, site_id FROM user_sites');
    const factoryRules = await h.pool.query(`SELECT code FROM access_rules WHERE action = 'factory.access'`);
    expect(factoryRules.rows.length).toBe(userSites.rows.length);
    for (const row of userSites.rows) {
      expect(factoryRules.rows.map((r) => r.code)).toContain(`factory:${row.user_id}:${row.site_id}`);
    }
    const paper = await h.pool.query('SELECT user_id, permission, site_id, counterpart_site_id FROM paper_permissions');
    const paperRules = await h.pool.query(`SELECT code FROM access_rules WHERE action LIKE 'papers.%'`);
    expect(paperRules.rows.length).toBe(paper.rows.length);
  });
});

describe('equivalence: every role, every capability', () => {
  it('returns exactly what the check it replaces returns, for every position role and both factories', async () => {
    for (const role of ALL_ROLES) {
      const p = rolePrincipal(role);
      const loaded = await loadRulesFor(p);
      for (const capability of CAPABILITIES) {
        for (const siteId of [undefined, f1, f2]) {
          const expected = can(p, capability.key as never, siteId);
          const actual = evaluateRules(p, { action: capability.key, resource: siteId ? { siteId } : {}, now: at() }, loaded).allowed;
          expect(actual, `${role} ${capability.key} ${siteId ?? 'anywhere'}`).toBe(expected);
        }
      }
    }
  });

  it('holds for every seeded account, with its own roles, factories and grants', async () => {
    for (const key of Object.keys(h.ids)) {
      const p = await principalOf(key);
      const loaded = await loadRulesFor(p);
      for (const capability of CAPABILITIES) {
        for (const siteId of [undefined, f1, f2]) {
          const expected = can(p, capability.key as never, siteId);
          const actual = evaluateRules(p, { action: capability.key, resource: siteId ? { siteId } : {}, now: at() }, loaded).allowed;
          expect(actual, `${key} ${capability.key} ${siteId ?? 'anywhere'}`).toBe(expected);
        }
      }
    }
  });
});

describe('equivalence: every shape of per-person override', () => {
  const shapes: { name: string; rows: { key: string; effect: 'allow' | 'deny'; siteId?: string | null; expiresAt?: string | null }[] }[] = [
    { name: 'no override', rows: [] },
    { name: 'a global allow the roles do not give', rows: [{ key: 'reports.dashboards', effect: 'allow' }] },
    { name: 'a global deny of something everyone holds', rows: [{ key: 'documents.exportPdf', effect: 'deny' }] },
    { name: 'an allow at one factory only', rows: [{ key: 'reports.dashboards', effect: 'allow', siteId: 'F1' }] },
    { name: 'a deny at one factory only', rows: [{ key: 'documents.exportPdf', effect: 'deny', siteId: 'F1' }] },
    { name: 'a global allow with a deny at one factory', rows: [{ key: 'files.download', effect: 'allow' }, { key: 'files.download', effect: 'deny', siteId: 'F1' }] },
    { name: 'a global deny with an allow at one factory', rows: [{ key: 'documents.cancel', effect: 'deny' }, { key: 'documents.cancel', effect: 'allow', siteId: 'F1' }] },
    { name: 'an allow that has already expired', rows: [{ key: 'reports.dashboards', effect: 'allow', expiresAt: new Date(Date.now() - 60_000).toISOString() }] },
    { name: 'a deny that has already expired', rows: [{ key: 'documents.exportPdf', effect: 'deny', expiresAt: new Date(Date.now() - 60_000).toISOString() }] },
    { name: 'an allow that expires in a minute', rows: [{ key: 'reports.dashboards', effect: 'allow', expiresAt: new Date(Date.now() + 60_000).toISOString() }] },
  ];

  it('the rules decide exactly what the check it replaces decided, for every shape', async () => {
    const employeeId = h.ids.employee as string;
    for (const shape of shapes) {
      const rows = shape.rows.map((r) => ({ ...r, siteId: r.siteId === 'F1' ? f1 : (r.siteId ?? null) }));
      await setOverrides(employeeId, rows);
      const p = await principalOf('employee');
      const loaded = await loadRulesFor(p);
      for (const capability of CAPABILITIES) {
        for (const siteId of [undefined, f1, f2]) {
          const expected = can(p, capability.key as never, siteId);
          const actual = evaluateRules(p, { action: capability.key, resource: siteId ? { siteId } : {}, now: at() }, loaded).allowed;
          expect(actual, `${shape.name}: ${capability.key} ${siteId ?? 'anywhere'}`).toBe(expected);
        }
      }
    }
    await setOverrides(employeeId, []);
  });

  it('stops applying an override the moment it expires, and says which rule it was', async () => {
    const employeeId = h.ids.employee as string;
    const expiring = new Date(Date.now() + 1500).toISOString();
    await setOverrides(employeeId, [{ key: 'reports.dashboards', effect: 'allow', expiresAt: expiring }]);
    const p = await principalOf('employee');
    const before = await engineAllows(p, 'reports.dashboards');
    expect(before).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 1700));
    const after = await engineAllows(p, 'reports.dashboards');
    expect(after).toBe(false);
    const decision = evaluateRules(p, { action: 'reports.dashboards', now: at() }, await loadRulesFor(p));
    expect(decision.expired.map((r) => r.code)).toContain(`override:${employeeId}:reports.dashboards:all:-:allow`);
    await setOverrides(employeeId, []);
  });

  it('keeps the generated rules true when the access screen changes a grant', async () => {
    const employeeId = h.ids.employee as string;
    await setOverrides(employeeId, [{ key: 'admin.audit', effect: 'allow', siteId: f1 }]);
    const stored = await h.pool.query(`SELECT subject_kind, resource_kind, resource_site_id, effect, origin FROM access_rules WHERE code = $1`, [
      `override:${employeeId}:admin.audit:${f1}:-:allow`,
    ]);
    expect(stored.rows).toEqual([{ subject_kind: 'person', resource_kind: 'factory', resource_site_id: f1, effect: 'allow', origin: 'generated' }]);
    await setOverrides(employeeId, []);
    const gone = await h.pool.query(`SELECT 1 FROM access_rules WHERE code = $1`, [`override:${employeeId}:admin.audit:${f1}:-:allow`]);
    expect(gone.rows).toEqual([]);
  });
});

describe('equivalence: paper rights', () => {
  it('the rules decide every paper right exactly as the check it replaces does', async () => {
    for (const key of Object.keys(h.ids)) {
      const p = await principalOf(key);
      const loaded = await loadRulesFor(p);
      for (const kind of PAPER_PERMISSION_KINDS) {
        for (const siteId of [f1, f2]) {
          for (const counterpart of kind.direction === 'route' ? [null, f1, f2] : [null]) {
            const expected = holdsPaperRight(p, kind.code as PaperPermissionKey, siteId, counterpart);
            const actual = evaluateRules(p, { action: kind.code, resource: { siteId, counterpartSiteId: counterpart }, now: at() }, loaded).allowed;
            expect(actual, `${key} ${kind.code} ${siteId} ${counterpart ?? '-'}`).toBe(expected);
          }
        }
      }
    }
  });
});

describe('equivalence: factory scope and department scope', () => {
  it('a factory is in reach exactly when the check it replaces says so', async () => {
    for (const key of Object.keys(h.ids)) {
      const p = await principalOf(key);
      const loaded = await loadRulesFor(p);
      for (const siteId of [f1, f2, randomUUID()]) {
        const expected = hasSiteAccess(p, siteId);
        const assigned = evaluateRules(p, { action: 'factory.access', resource: { siteId }, now: at() }, loaded).allowed;
        const across = evaluateRules(p, { action: 'visibility.otherFactories', resource: { siteId }, now: at() }, loaded).allowed;
        expect(assigned || across, `${key} ${siteId}`).toBe(expected);
      }
    }
  });

  it('a department-scoped grant opens exactly the departments it names', async () => {
    const employeeId = h.ids.employee as string;
    await setOverrides(employeeId, [{ key: 'departments.viewSpecific', effect: 'allow', departmentId: d2 }]);
    const p = await principalOf('employee');
    const loaded = await loadRulesFor(p);
    const expected = visibleDepartmentIds(p);
    for (const departmentId of [d1, d2]) {
      const actual = evaluateRules(p, { action: 'departments.viewSpecific', resource: { departmentId }, now: at() }, loaded).allowed;
      expect(actual, departmentId).toBe(expected.includes(departmentId));
    }
    await setOverrides(employeeId, []);
  });
});

describe('the generated rules follow the account', () => {
  it('writes and removes them with the account itself', async () => {
    const id = randomUUID();
    await h.pool.query(`INSERT INTO users (id, email, full_name, password_hash) VALUES ($1, $2, 'Rules Test', 'x')`, [id, `rules-${id}@flow.test`]);
    await h.pool.query(`INSERT INTO user_sites (user_id, site_id) VALUES ($1, $2)`, [id, f2]);
    const written = await h.pool.query(`SELECT code FROM access_rules WHERE subject_user_id = $1`, [id]);
    expect(written.rows.map((r) => r.code)).toEqual([`factory:${id}:${f2}`]);
    await h.pool.query('DELETE FROM users WHERE id = $1', [id]);
    const left = await h.pool.query(`SELECT 1 FROM access_rules WHERE subject_user_id = $1`, [id]);
    expect(left.rows).toEqual([]);
  });

  it('leaves a rule written on the rules screen alone when it rewrites the generated ones', async () => {
    const employeeId = h.ids.employee as string;
    await h.pool.query(
      `INSERT INTO access_rules (code, subject_kind, subject_user_id, action, resource_kind, effect, origin, note)
       VALUES ('manual:test:employee', 'person', $1, 'reports.dashboards', 'global', 'allow', 'manual', 'Written by hand')`,
      [employeeId],
    );
    await setOverrides(employeeId, [{ key: 'files.download', effect: 'deny' }]);
    const kept = await h.pool.query(`SELECT 1 FROM access_rules WHERE code = 'manual:test:employee'`);
    expect(kept.rows.length).toBe(1);
    await setOverrides(employeeId, []);
    await h.pool.query(`DELETE FROM access_rules WHERE code = 'manual:test:employee'`);
  });
});
