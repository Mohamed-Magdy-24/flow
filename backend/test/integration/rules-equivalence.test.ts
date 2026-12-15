import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CAPABILITIES, can, capabilityMap, defaultRolesOf } from '../../src/domain/capabilities.js';
import { hasSiteAccess, visibleDepartmentIds, visibleSiteIds, type Principal } from '../../src/domain/authorization.js';
import { PAPER_PERMISSION_KINDS, holdsPaperRight, type PaperGrant, type PaperPermissionKey } from '../../src/domain/paper-permissions.js';
import { evaluateRules } from '../../src/domain/rules/evaluate.js';
import { RuleRepository } from '../../src/infrastructure/repositories/rule-repository.js';
import { startHarness, type Harness } from './harness.js';

/**
 * The rules engine replaced the checks the product made before it, so those checks are kept here as
 * the oracle: every role against every capability, every seeded account, every shape of per-person
 * override, every paper right, factory scope, department scope and expiry. The live implementation
 * must return exactly what the oracle returns, case by case.
 *
 * The oracle is a copy of the code this change removed. It reads the same grant rows the access
 * screens write, so it is a fair comparison and not a second implementation of the new model.
 */

interface LegacyOverride {
  readonly key: string;
  readonly effect: 'allow' | 'deny';
  readonly siteId: string | null;
  readonly departmentId: string | null;
}

interface LegacyPrincipal {
  readonly id: string;
  readonly roles: readonly string[];
  readonly siteIds: readonly string[];
  readonly departmentId: string | null;
  readonly managedDepartmentIds: readonly string[];
  readonly capabilityOverrides: readonly LegacyOverride[];
  readonly paperPermissions: readonly PaperGrant[];
}

/** The old capability check: a factory-scoped override wins over the global one, then the role default. */
function legacyCan(p: LegacyPrincipal, key: string, siteId?: string): boolean {
  const ovs = p.capabilityOverrides.filter((o) => o.key === key);
  const scoped = siteId !== undefined ? ovs.find((o) => o.siteId === siteId) : undefined;
  const effect = (scoped ?? ovs.find((o) => o.siteId === null))?.effect;
  if (effect === 'deny') return false;
  if (effect === 'allow') return true;
  return capabilityMap.get(key)?.everyone === true || defaultRolesOf(key as never).some((r) => p.roles.includes(r));
}

function legacyHasSiteAccess(p: LegacyPrincipal, siteId: string): boolean {
  return legacyCan(p, 'visibility.otherFactories', siteId) || p.siteIds.includes(siteId);
}

function legacyVisibleSiteIds(p: LegacyPrincipal): readonly string[] | 'all' {
  if (legacyCan(p, 'visibility.otherFactories')) return 'all';
  const extra = p.capabilityOverrides.filter((o) => o.key === 'visibility.otherFactories' && o.effect === 'allow' && o.siteId !== null).map((o) => o.siteId as string);
  return [...new Set([...p.siteIds, ...extra])];
}

function legacyVisibleDepartmentIds(p: LegacyPrincipal): readonly string[] {
  const own = legacyCan(p, 'departments.viewOwn') ? p.managedDepartmentIds : [];
  const granted = p.capabilityOverrides.filter((o) => o.key === 'departments.viewSpecific' && o.effect === 'allow' && o.departmentId).map((o) => o.departmentId as string);
  const denied = new Set(p.capabilityOverrides.filter((o) => o.key === 'departments.viewSpecific' && o.effect === 'deny' && o.departmentId).map((o) => o.departmentId as string));
  return [...new Set([...own, ...granted])].filter((d) => !denied.has(d));
}

function legacyHoldsPaperRight(p: LegacyPrincipal, permission: string, siteId: string, counterpartSiteId: string | null = null): boolean {
  return p.paperPermissions.some((g) => g.permission === permission && g.siteId === siteId && (g.counterpartSiteId ?? null) === counterpartSiteId);
}

let h: Harness;
let rules: RuleRepository;
let f1: string;
let f2: string;
let d1: string;
let d2: string;

const at = (): string => new Date().toISOString();
const GLOBAL = '00000000-0000-0000-0000-000000000000';

async function loadRulesFor(p: Principal) {
  return rules.loadFor(h.pool, p);
}

/** The principal as the product builds it now, and the same account in the shape the old checks read. */
async function bothShapes(key: string): Promise<{ live: Principal; legacy: LegacyPrincipal }> {
  const id = h.ids[key];
  if (!id) throw new Error(`no seeded account ${key}`);
  const live = await h.services.users.loadPrincipal(h.pool, id);
  if (!live) throw new Error(`no principal for ${key}`);
  return { live, legacy: await legacyOf(live) };
}

async function legacyOf(live: Principal): Promise<LegacyPrincipal> {
  const ov = await h.pool.query(`SELECT capability, effect, site_id, department_id FROM user_capabilities WHERE user_id = $1 AND (expires_at IS NULL OR expires_at > now())`, [live.id]);
  const paper = await h.pool.query('SELECT permission, site_id, counterpart_site_id FROM paper_permissions WHERE user_id = $1', [live.id]);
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

async function setOverrides(userId: string, rows: { key: string; effect: 'allow' | 'deny'; siteId?: string | null; departmentId?: string | null; expiresAt?: string | null }[]) {
  await h.pool.query('DELETE FROM user_capabilities WHERE user_id = $1', [userId]);
  for (const row of rows) {
    await h.pool.query(
      `INSERT INTO user_capabilities (user_id, capability, effect, site_id, department_id, expires_at, set_by)
       VALUES ($1, $2, $3, $4, $5, $6, $1)`,
      [userId, row.key, row.effect, row.siteId ?? GLOBAL, row.departmentId ?? GLOBAL, row.expiresAt ?? null],
    );
  }
}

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
    const userSites = await h.pool.query('SELECT user_id, site_id FROM user_sites');
    const factoryRules = await h.pool.query(`SELECT code FROM access_rules WHERE action = 'factory.access'`);
    expect(factoryRules.rows.length).toBe(userSites.rows.length);
    for (const row of userSites.rows) expect(factoryRules.rows.map((r) => r.code)).toContain(`factory:${row.user_id}:${row.site_id}`);
    const paper = await h.pool.query('SELECT user_id, permission, site_id, counterpart_site_id FROM paper_permissions');
    const paperRules = await h.pool.query(`SELECT code FROM access_rules WHERE action LIKE 'papers.%'`);
    expect(paperRules.rows.length).toBe(paper.rows.length);
  });
});

describe('equivalence: every role, every capability', () => {
  it('returns exactly what the check it replaced returns, for every position role and both factories', async () => {
    const catalogue = (await h.pool.query<{ code: string }>('SELECT code FROM roles WHERE active ORDER BY sort_order, code')).rows.map((r) => r.code);
    for (const role of catalogue) {
      const base: Principal = { id: randomUUID(), roles: [role], siteIds: [], departmentId: null, managedDepartmentIds: [], rules: [] };
      const live: Principal = { ...base, rules: await loadRulesFor(base) };
      const legacy: LegacyPrincipal = { ...base, capabilityOverrides: [], paperPermissions: [] };
      for (const capability of CAPABILITIES) {
        for (const siteId of [undefined, f1, f2]) {
          expect(can(live, capability.key as never, siteId), `${role} ${capability.key} ${siteId ?? 'anywhere'}`).toBe(legacyCan(legacy, capability.key, siteId));
        }
      }
    }
  });

  it('holds for every seeded account, with its own roles, factories and grants', async () => {
    for (const key of Object.keys(h.ids)) {
      const { live, legacy } = await bothShapes(key);
      for (const capability of CAPABILITIES) {
        for (const siteId of [undefined, f1, f2]) {
          expect(can(live, capability.key as never, siteId), `${key} ${capability.key} ${siteId ?? 'anywhere'}`).toBe(legacyCan(legacy, capability.key, siteId));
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

  it('the rules decide exactly what the check it replaced decided, for every shape', async () => {
    const employeeId = h.ids.employee as string;
    for (const shape of shapes) {
      const rows = shape.rows.map((r) => ({ ...r, siteId: r.siteId === 'F1' ? f1 : (r.siteId ?? null) }));
      await setOverrides(employeeId, rows);
      const { live, legacy } = await bothShapes('employee');
      for (const capability of CAPABILITIES) {
        for (const siteId of [undefined, f1, f2]) {
          expect(can(live, capability.key as never, siteId), `${shape.name}: ${capability.key} ${siteId ?? 'anywhere'}`).toBe(legacyCan(legacy, capability.key, siteId));
        }
      }
    }
    await setOverrides(employeeId, []);
  });

  it('stops applying an override the moment it expires, and says which rule it was', async () => {
    const employeeId = h.ids.employee as string;
    await setOverrides(employeeId, [{ key: 'reports.dashboards', effect: 'allow', expiresAt: new Date(Date.now() + 1500).toISOString() }]);
    const { live } = await bothShapes('employee');
    expect(can(live, 'reports.dashboards')).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 1700));
    const after = await h.services.users.loadPrincipal(h.pool, employeeId);
    expect(can(after!, 'reports.dashboards')).toBe(false);
    // The rule is still readable, so the why panel can say it ran out rather than stay silent.
    const decision = evaluateRules(after!, { action: 'reports.dashboards', now: at() }, await loadRulesFor(after!));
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

describe('equivalence: paper rights, factory scope and department scope', () => {
  it('the rules decide every paper right exactly as the check it replaced does', async () => {
    for (const key of Object.keys(h.ids)) {
      const { live, legacy } = await bothShapes(key);
      for (const kind of PAPER_PERMISSION_KINDS) {
        for (const siteId of [f1, f2]) {
          for (const counterpart of kind.direction === 'route' ? [null, f1, f2] : [null]) {
            expect(holdsPaperRight(live, kind.code as PaperPermissionKey, siteId, counterpart), `${key} ${kind.code} ${siteId} ${counterpart ?? '-'}`).toBe(
              legacyHoldsPaperRight(legacy, kind.code, siteId, counterpart),
            );
          }
        }
      }
    }
  });

  it('a factory is in reach exactly when the check it replaced says so, and a factory allow opens exactly that factory', async () => {
    for (const key of Object.keys(h.ids)) {
      const { live, legacy } = await bothShapes(key);
      for (const siteId of [f1, f2, randomUUID()]) {
        expect(hasSiteAccess(live, siteId), `${key} ${siteId}`).toBe(legacyHasSiteAccess(legacy, siteId));
      }
      expect(visibleSiteIds(live)).toEqual(legacyVisibleSiteIds(legacy));
    }
    const employeeId = h.ids.employee as string;
    await setOverrides(employeeId, [{ key: 'visibility.otherFactories', effect: 'allow', siteId: f2 }]);
    const { live, legacy } = await bothShapes('employee');
    expect(visibleSiteIds(live)).toEqual(legacyVisibleSiteIds(legacy));
    expect(hasSiteAccess(live, f2)).toBe(true);
    await setOverrides(employeeId, []);
  });

  it('a department-scoped grant opens exactly the departments it names', async () => {
    const employeeId = h.ids.employee as string;
    await setOverrides(employeeId, [{ key: 'departments.viewSpecific', effect: 'allow', departmentId: d2 }]);
    const { live, legacy } = await bothShapes('employee');
    const expected = legacyVisibleDepartmentIds(legacy);
    expect(visibleDepartmentIds(live)).toEqual(expected);
    const loaded = await loadRulesFor(live);
    for (const departmentId of [d1, d2]) {
      const allowed = evaluateRules(live, { action: 'departments.viewSpecific', resource: { departmentId }, now: at() }, loaded).allowed;
      expect(allowed, departmentId).toBe(expected.includes(departmentId));
    }
    await setOverrides(employeeId, []);
  });
});

describe('a hard deny cannot be bought around', () => {
  async function hardDeny(code: string, action: string, resource: { kind: 'global' | 'department'; departmentId?: string }) {
    await h.pool.query(
      `INSERT INTO access_rules (code, subject_kind, action, resource_kind, resource_department_id, effect, hard_deny, origin, note)
       VALUES ($1, 'everyone', $2, $3, $4, 'deny', true, 'manual', 'Test hard deny')`,
      [code, action, resource.kind, resource.departmentId ?? null],
    );
  }

  it('refuses even when a rule on the person allows it, and names the hard rule', async () => {
    const employeeId = h.ids.employee as string;
    await setOverrides(employeeId, [{ key: 'documents.viewAmount', effect: 'allow' }]);
    await hardDeny('test:hard:amount', 'documents.viewAmount', { kind: 'global' });
    const live = await h.services.users.loadPrincipal(h.pool, employeeId);
    expect(can(live!, 'documents.viewAmount')).toBe(false);
    const decision = evaluateRules(live!, { action: 'documents.viewAmount', now: at() }, await loadRulesFor(live!));
    expect(decision.reason).toBe('hard-deny');
    expect(decision.decidedBy?.code).toBe('test:hard:amount');
    await h.pool.query(`DELETE FROM access_rules WHERE code = 'test:hard:amount'`);
    await setOverrides(employeeId, []);
  });

  it('refuses only the department it names', async () => {
    await hardDeny('test:hard:dept', 'documents.viewAmount', { kind: 'department', departmentId: d1 });
    const { live } = await bothShapes('cfo');
    const loaded = await loadRulesFor(live);
    const inD1 = evaluateRules(live, { action: 'documents.viewAmount', resource: { departmentId: d1 }, now: at() }, loaded);
    const inD2 = evaluateRules(live, { action: 'documents.viewAmount', resource: { departmentId: d2 }, now: at() }, loaded);
    expect(inD1.allowed).toBe(false);
    expect(inD1.reason).toBe('hard-deny');
    expect(inD2.allowed).toBe(true);
    await h.pool.query(`DELETE FROM access_rules WHERE code = 'test:hard:dept'`);
  });

  it('the database refuses a hard deny that is not a deny', async () => {
    await expect(
      h.pool.query(
        `INSERT INTO access_rules (code, subject_kind, action, resource_kind, effect, hard_deny)
         VALUES ('test:hard:allow', 'everyone', 'documents.viewAmount', 'global', 'allow', true)`,
      ),
    ).rejects.toThrow(/access_rules_hard_deny_check/);
  });
});

describe('field-level control reaches the payload', () => {
  let token = '';
  let docId = '';

  beforeAll(async () => {
    token = await h.login('employee');
    const r = await h.call('POST', '/documents', {
      token,
      body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Field control', amount: '1250.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' } },
    });
    expect(r.status).toBe(201);
    docId = r.body.id;
  }, 60_000);

  async function fieldRule(code: string, action: string, field: string | null, effect: 'allow' | 'deny') {
    await h.pool.query(
      `INSERT INTO access_rules (code, subject_kind, subject_user_id, action, resource_kind, resource_name, effect, origin, note)
       VALUES ($1, 'person', $2, $3, $4, $5, $6, 'manual', 'Test field rule')`,
      [code, h.ids.employee, action, field === null ? 'global' : 'field', field, effect],
    );
  }

  it('an account that may not see the amount gets no amount key at all, on the paper or on the print sheet', async () => {
    await fieldRule('test:field:amount', 'documents.viewAmount', 'amount', 'deny');
    const detail = await h.call('GET', `/documents/${docId}`, { token });
    expect(detail.status).toBe(200);
    expect('amount' in detail.body).toBe(false);
    const principal = await h.services.users.loadPrincipal(h.pool, h.ids.employee as string);
    const sheet = await h.services.documentReads.printSheet(principal!, docId);
    expect('amount' in sheet.detail).toBe(false);
    await h.pool.query(`DELETE FROM access_rules WHERE code = 'test:field:amount'`);
    const back = await h.call('GET', `/documents/${docId}`, { token });
    expect(back.body.amount).toBe('1250.00');
  });

  it('a hidden field is absent from the payload and from the field list, not blanked', async () => {
    await fieldRule('test:field:payee', 'documents.viewField', 'payee', 'deny');
    const detail = await h.call('GET', `/documents/${docId}`, { token });
    expect(detail.body.payload).not.toHaveProperty('payee');
    expect(detail.body.payload).toHaveProperty('purpose', 'Test');
    expect(detail.body.fields.map((f: { key: string }) => f.key)).not.toContain('payee');
    const principal = await h.services.users.loadPrincipal(h.pool, h.ids.employee as string);
    const sheet = await h.services.documentReads.printSheet(principal!, docId);
    expect(sheet.detail.payload).not.toHaveProperty('payee');
    expect(sheet.fields.map((f) => f.key)).not.toContain('payee');
    await h.pool.query(`DELETE FROM access_rules WHERE code = 'test:field:payee'`);
  });
});

describe('a refusal says which rule refused', () => {
  const setOv = (token: string, overrides: unknown[]) => h.call('PUT', `/access/users/${h.ids.employee}/capabilities`, { token, body: { overrides } });

  it('names the rule when a rule refused, and says no rule allowed it when none did', async () => {
    const token = await h.login('employee');
    const cfo = await h.login('cfo');
    // No rule allows the employee to change capabilities, so the refusal says exactly that.
    const none = await setOv(token, []);
    expect(none.status).toBe(403);
    expect(none.body.error.code).toBe('forbidden');
    expect(none.body.error.ruleReason).toBe('no-matching-rule');
    // A rule that refuses is named in the refusal.
    const denied = await h.call('PUT', `/access/users/${h.ids.employee}/capabilities`, { token: cfo, body: { overrides: [{ key: 'admin.userRoles', effect: 'deny' }] } });
    expect(denied.status).toBe(204);
    const named = await setOv(token, []);
    expect(named.status).toBe(403);
    expect(named.body.error.ruleReason).toBe('rule');
    expect(named.body.error.rule).toBe(`override:${h.ids.employee}:admin.userRoles:all:-:deny`);
    await h.call('PUT', `/access/users/${h.ids.employee}/capabilities`, { token: cfo, body: { overrides: [] } });
  });
});
