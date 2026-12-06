import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO_USERS } from '../../src/infrastructure/db/seed-demo.js';
import { startHarness, TEST_PASSWORD, type Harness } from './harness.js';

/**
 * Mobile app paths. The Flutter app (mobile/lib/src/api.dart and screens.dart) is a native client: it sends no Origin
 * header, only the CSRF header on refresh and logout, and it keeps the refresh token from the Set-Cookie header.
 * It makes exactly these calls: login, register options, refresh, logout, GET /me, GET /documents?scope=visible,
 * GET /documents/:id, GET /tracking/documents/:id/paper and /trail (only when /me says tracking), and
 * POST /documents/:id/approve.
 * For every seeded role the sequence must never answer 5xx, must answer what the role may see, and must refuse
 * the other factory's data.
 */
let h: Harness;
const MARK_F1 = 'MARK-M-F1-4410';
const MARK_F2 = 'MARK-M-F2-4411';
let docA = '';
let docB = '';
// Accounts that are global by design (see factory-isolation.test.ts): they may see both factories.
const GLOBAL = new Set(['cfo', 'gm', 'finance', 'treasury', 'accountsadmin', 'accountant', 'supervisor', 'accountsmanager', 'treasuryofficer']);

// The app's login and refresh, as the native client sends them.
const nativeLogin = async (email: string) => {
  const r = await h.call('POST', '/auth/login', { body: { email, password: TEST_PASSWORD } });
  const setCookie = String((r.headers as Record<string, unknown>)['set-cookie'] ?? '');
  const cookie = /flow_rt=([^;]+)/.exec(setCookie)?.[1] ?? '';
  return { status: r.status, access: (r.body as { accessToken?: string } | null)?.accessToken ?? '', refresh: cookie };
};

async function draft(as: string, token: string, siteId: string, summary: string): Promise<string> {
  const r = await h.call('POST', '/documents', {
    token,
    body: { typeCode: 'PR', siteId, summary, amount: null, currency: null, payload: { description: 'Valves', requiredBy: '2026-12-20' } },
  });
  expect(r.status, `draft as ${as}`).toBe(201);
  const id = (r.body as { id: string }).id;
  const d = await h.call('GET', `/documents/${id}`, { token });
  const s = await h.call('POST', `/documents/${id}/submit`, { token, body: { version: (d.body as { version: number }).version } });
  expect(s.status).toBe(204);
  return id;
}

beforeAll(async () => {
  h = await startHarness();
  const emp = await nativeLogin(`employee@flow.test`);
  docA = await draft('employee', emp.access, h.sites.F1, `${MARK_F1} mobile request`);
  const emp2 = await nativeLogin(`employee2@flow.test`);
  docB = await draft('employee2', emp2.access, h.sites.F2, `${MARK_F2} mobile request`);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('mobile app paths: every seeded role', () => {
  const keys = DEMO_USERS.map((u) => u.key);

  it.each(keys)('%s: login, /me, list, open, tracking and refresh never answer 5xx and match the role', async (key) => {
    const session = await nativeLogin(`${key}@flow.test`);
    expect(session.status, 'login').toBe(200);
    expect(session.refresh, 'refresh cookie is sent back to the app').not.toBe('');

    const me = await h.call('GET', '/me', { token: session.access });
    expect(me.status, '/me').toBe(200);
    const eff = (me.body as { effective: Record<string, boolean> }).effective;
    expect(eff).toBeTypeOf('object');

    const list = await h.call('GET', '/documents?scope=visible', { token: session.access });
    expect(list.status, 'documents?scope=visible').toBe(200);
    expect(Array.isArray((list.body as { items: unknown[] }).items)).toBe(true);
    const listed = JSON.stringify(list.body);
    const isGlobal = GLOBAL.has(key);
    const isF2 = key.endsWith('2');
    if (!isGlobal && isF2) expect(listed, 'F2 account must not list the F1 request').not.toContain(MARK_F1);
    if (!isGlobal && !isF2) expect(listed, 'F1 account must not list the F2 request').not.toContain(MARK_F2);

    const open = await h.call('GET', `/documents/${docA}`, { token: session.access });
    expect(open.status < 500, `open F1 request as ${key}: ${open.status}`).toBe(true);
    if (!isGlobal && isF2) expect(open.status, `F2 role ${key} must not open the F1 request`).not.toBe(200);

    const openB = await h.call('GET', `/documents/${docB}`, { token: session.access });
    expect(openB.status < 500, `open F2 request as ${key}: ${openB.status}`).toBe(true);
    if (!isGlobal && !isF2) expect(openB.status, `F1 role ${key} must not open the F2 request`).not.toBe(200);

    for (const path of [`/tracking/documents/${docA}/paper`, `/tracking/documents/${docA}/trail`]) {
      const t = await h.call('GET', path, { token: session.access });
      expect(t.status < 500, `${path} as ${key}: ${t.status}`).toBe(true);
      if (eff.tracking !== true) expect(t.status, `${path} without tracking.view`).toBe(403);
    }

    const refresh = await h.call('POST', '/auth/refresh', { headers: { 'x-requested-with': 'flow', cookie: `flow_rt=${session.refresh}` } });
    expect(refresh.status, 'refresh').toBe(200);
    expect((refresh.body as { accessToken?: string }).accessToken).toBeTypeOf('string');
  });

  it('the department manager (F1) can open and approve an F1 request from the app, and cannot touch F2', async () => {
    const dm = await nativeLogin('deptmanager@flow.test');
    const dm2 = await nativeLogin('deptmanager2@flow.test');
    const got = await h.call('GET', `/documents/${docA}`, { token: dm.access });
    expect(got.status, 'F1 department manager opens the F1 request').toBe(200);
    const crossApprove = await h.call('POST', `/documents/${docA}/approve`, { token: dm2.access, body: { version: (got.body as { version: number }).version } });
    expect(crossApprove.status, 'F2 department manager cannot approve an F1 request').not.toBe(204);
    const ok = await h.call('POST', `/documents/${docA}/approve`, { token: dm.access, body: { version: (got.body as { version: number }).version } });
    expect(ok.status, 'F1 department manager approves').toBe(204);
    // After approving, the app reloads the same screen: the approver must still open the request and its custody.
    const after = await h.call('GET', `/documents/${docA}`, { token: dm.access });
    expect(after.status, 'approver reloads the request after approving').toBe(200);
    // The approver has no tracking.view, so custody screens are refused (the app hides them for this role).
    const me = await h.call('GET', '/me', { token: dm.access });
    expect(me.status).toBe(200);
    if ((me.body as { effective: Record<string, boolean> }).effective.tracking !== true) {
      const trail = await h.call('GET', `/tracking/documents/${docA}/trail`, { token: dm.access });
      const paper = await h.call('GET', `/tracking/documents/${docA}/paper`, { token: dm.access });
      expect(trail.status, 'trail without tracking.view').toBe(403);
      expect(paper.status, 'paper without tracking.view').toBe(403);
    }
    const listAfter = await h.call('GET', '/documents?scope=visible', { token: dm.access });
    expect(listAfter.status).toBe(200);
    const ids = ((listAfter.body as { items: { id: string }[] }).items ?? []).map((i) => i.id);
    expect(ids, 'the approved request stays in the approver list').toContain(docA);
  });

  it('refresh with a rotated token ends that session family (reuse is refused), and a 401 is not a server error', async () => {
    const s = await nativeLogin('employee@flow.test');
    const first = await h.call('POST', '/auth/refresh', { headers: { 'x-requested-with': 'flow', cookie: `flow_rt=${s.refresh}` } });
    expect(first.status).toBe(200);
    const reuse = await h.call('POST', '/auth/refresh', { headers: { 'x-requested-with': 'flow', cookie: `flow_rt=${s.refresh}` } });
    expect(reuse.status).toBe(401);
    const noCsrf = await h.call('POST', '/auth/refresh', { headers: { cookie: `flow_rt=${s.refresh}` } });
    expect(noCsrf.status).toBe(403);
  });

  it('registration options for the app: public, names and factory codes only', async () => {
    const r = await h.call('GET', '/auth/registration-options');
    expect(r.status).toBe(200);
    const deps = (r.body as { departments: Record<string, unknown>[] }).departments;
    expect(deps.length).toBeGreaterThan(0);
    for (const d of deps) expect(Object.keys(d).sort()).toEqual(['id', 'nameAr', 'nameEn', 'siteCode', 'siteId'].sort());
  });
});
