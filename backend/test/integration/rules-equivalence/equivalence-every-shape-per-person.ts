import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CAPABILITIES, can } from '../../../src/domain/capabilities.js';
import { hasSiteAccess, visibleDepartmentIds, visibleSiteIds } from '../../../src/domain/authorization.js';
import { PAPER_PERMISSION_KINDS, holdsPaperRight, type PaperPermissionKey } from '../../../src/domain/paper-permissions.js';
import { evaluateRules } from '../../../src/domain/rules/evaluate.js';
import { h, f1, setOverrides, bothShapes, f2, legacyCan, at, loadRulesFor, legacyHoldsPaperRight, legacyHasSiteAccess, legacyVisibleSiteIds, d2, legacyVisibleDepartmentIds, d1 } from './migration-and-role-equivalence.js';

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
    const employeeId = h.value.ids.employee as string;
    for (const shape of shapes) {
      const rows = shape.rows.map((r) => ({ ...r, siteId: r.siteId === 'F1' ? f1.value : (r.siteId ?? null) }));
      await setOverrides(employeeId, rows);
      const { live, legacy } = await bothShapes('employee');
      for (const capability of CAPABILITIES) {
        for (const siteId of [undefined, f1.value, f2.value]) {
          expect(can(live, capability.key as never, siteId), `${shape.name}: ${capability.key} ${siteId ?? 'anywhere'}`).toBe(legacyCan(legacy, capability.key, siteId));
        }
      }
    }
    await setOverrides(employeeId, []);
  });

  it('stops applying an override the moment it expires, and says which rule it was', async () => {
    const employeeId = h.value.ids.employee as string;
    await setOverrides(employeeId, [{ key: 'reports.dashboards', effect: 'allow', expiresAt: new Date(Date.now() + 1500).toISOString() }]);
    const { live } = await bothShapes('employee');
    expect(can(live, 'reports.dashboards')).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 1700));
    const after = await h.value.services.users.loadPrincipal(h.value.pool, employeeId);
    expect(can(after!, 'reports.dashboards')).toBe(false);
    // The rule is still readable, so the why panel can say it ran out rather than stay silent.
    const decision = evaluateRules(after!, { action: 'reports.dashboards', now: at() }, await loadRulesFor(after!));
    expect(decision.expired.map((r) => r.code)).toContain(`override:${employeeId}:reports.dashboards:all:-:allow`);
    await setOverrides(employeeId, []);
  });

  it('keeps the generated rules true when the access screen changes a grant', async () => {
    const employeeId = h.value.ids.employee as string;
    await setOverrides(employeeId, [{ key: 'admin.audit', effect: 'allow', siteId: f1.value }]);
    const stored = await h.value.pool.query(`SELECT subject_kind, resource_kind, resource_site_id, effect, origin FROM access_rules WHERE code = $1`, [
      `override:${employeeId}:admin.audit:${f1.value}:-:allow`,
    ]);
    expect(stored.rows).toEqual([{ subject_kind: 'person', resource_kind: 'factory', resource_site_id: f1.value, effect: 'allow', origin: 'generated' }]);
    await setOverrides(employeeId, []);
    const gone = await h.value.pool.query(`SELECT 1 FROM access_rules WHERE code = $1`, [`override:${employeeId}:admin.audit:${f1.value}:-:allow`]);
    expect(gone.rows).toEqual([]);
  });
});

describe('equivalence: paper rights, factory scope and department scope', () => {
  it('the rules decide every paper right exactly as the check it replaced does', async () => {
    for (const key of Object.keys(h.value.ids)) {
      const { live, legacy } = await bothShapes(key);
      for (const kind of PAPER_PERMISSION_KINDS) {
        for (const siteId of [f1.value, f2.value]) {
          for (const counterpart of kind.direction === 'route' ? [null, f1.value, f2.value] : [null]) {
            expect(holdsPaperRight(live, kind.code as PaperPermissionKey, siteId, counterpart), `${key} ${kind.code} ${siteId} ${counterpart ?? '-'}`).toBe(
              legacyHoldsPaperRight(legacy, kind.code, siteId, counterpart),
            );
          }
        }
      }
    }
  });

  it('a factory is in reach exactly when the check it replaced says so, and a factory allow opens exactly that factory', async () => {
    for (const key of Object.keys(h.value.ids)) {
      const { live, legacy } = await bothShapes(key);
      for (const siteId of [f1.value, f2.value, randomUUID()]) {
        expect(hasSiteAccess(live, siteId), `${key} ${siteId}`).toBe(legacyHasSiteAccess(legacy, siteId));
      }
      expect(visibleSiteIds(live)).toEqual(legacyVisibleSiteIds(legacy));
    }
    const employeeId = h.value.ids.employee as string;
    await setOverrides(employeeId, [{ key: 'visibility.otherFactories', effect: 'allow', siteId: f2.value }]);
    const { live, legacy } = await bothShapes('employee');
    expect(visibleSiteIds(live)).toEqual(legacyVisibleSiteIds(legacy));
    expect(hasSiteAccess(live, f2.value)).toBe(true);
    await setOverrides(employeeId, []);
  });

  it('a department-scoped grant opens exactly the departments it names', async () => {
    const employeeId = h.value.ids.employee as string;
    await setOverrides(employeeId, [{ key: 'departments.viewSpecific', effect: 'allow', departmentId: d2.value }]);
    const { live, legacy } = await bothShapes('employee');
    const expected = legacyVisibleDepartmentIds(legacy);
    expect(visibleDepartmentIds(live)).toEqual(expected);
    const loaded = await loadRulesFor(live);
    for (const departmentId of [d1.value, d2.value]) {
      const allowed = evaluateRules(live, { action: 'departments.viewSpecific', resource: { departmentId }, now: at() }, loaded).allowed;
      expect(allowed, departmentId).toBe(expected.includes(departmentId));
    }
    await setOverrides(employeeId, []);
  });
});

describe('a hard deny cannot be bought around', () => {
  async function hardDeny(code: string, action: string, resource: { kind: 'global' | 'department'; departmentId?: string }) {
    await h.value.pool.query(
      `INSERT INTO access_rules (code, subject_kind, action, resource_kind, resource_department_id, effect, hard_deny, origin, note)
       VALUES ($1, 'everyone', $2, $3, $4, 'deny', true, 'manual', 'Test hard deny')`,
      [code, action, resource.kind, resource.departmentId ?? null],
    );
  }

  it('refuses even when a rule on the person allows it, and names the hard rule', async () => {
    const employeeId = h.value.ids.employee as string;
    await setOverrides(employeeId, [{ key: 'documents.viewAmount', effect: 'allow' }]);
    await hardDeny('test:hard:amount', 'documents.viewAmount', { kind: 'global' });
    const live = await h.value.services.users.loadPrincipal(h.value.pool, employeeId);
    expect(can(live!, 'documents.viewAmount')).toBe(false);
    const decision = evaluateRules(live!, { action: 'documents.viewAmount', now: at() }, await loadRulesFor(live!));
    expect(decision.reason).toBe('hard-deny');
    expect(decision.decidedBy?.code).toBe('test:hard:amount');
    await h.value.pool.query(`DELETE FROM access_rules WHERE code = 'test:hard:amount'`);
    await setOverrides(employeeId, []);
  });

  it('refuses only the department it names', async () => {
    await hardDeny('test:hard:dept', 'documents.viewAmount', { kind: 'department', departmentId: d1.value });
    const { live } = await bothShapes('cfo');
    const loaded = await loadRulesFor(live);
    const inD1 = evaluateRules(live, { action: 'documents.viewAmount', resource: { departmentId: d1.value }, now: at() }, loaded);
    const inD2 = evaluateRules(live, { action: 'documents.viewAmount', resource: { departmentId: d2.value }, now: at() }, loaded);
    expect(inD1.allowed).toBe(false);
    expect(inD1.reason).toBe('hard-deny');
    expect(inD2.allowed).toBe(true);
    await h.value.pool.query(`DELETE FROM access_rules WHERE code = 'test:hard:dept'`);
  });

  it('the database refuses a hard deny that is not a deny', async () => {
    await expect(
      h.value.pool.query(
        `INSERT INTO access_rules (code, subject_kind, action, resource_kind, effect, hard_deny)
         VALUES ('test:hard:allow', 'everyone', 'documents.viewAmount', 'global', 'allow', true)`,
      ),
    ).rejects.toThrow(/access_rules_hard_deny_check/);
  });
});
