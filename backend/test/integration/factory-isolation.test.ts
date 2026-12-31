import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * Factory isolation matrix. Users bound to factory F1 (A) must never reach anything that belongs to factory F2 (B):
 * documents, attachments, chat, approvals, paper tracking, archive, audit, notifications, users and direct messages.
 * Every case runs for three F1 accounts (employee, department manager, factory manager).
 * Data created in F2 carries the marker MARK-B in its text, so a leak anywhere in a response body is caught by value.
 */
let h: Harness;
const tok: Record<string, string> = {};
const A_USERS = ['employee', 'deptmanager', 'factorymanager'] as const;
const MARK = 'MARK-B-7731';
let docB = '';
let docBVersion = 0;
let attB = '';
let msgB = '';
let archB = '';
let archFileB = '';
let docA = '';

const multipart = (fields: Record<string, string>, filename: string, content: string) => {
  const b = '----flowb';
  const parts = Object.entries(fields).map(([k, v]) => `--${b}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`);
  parts.push(`--${b}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: text/plain\r\n\r\n${content}\r\n--${b}--\r\n`);
  return { payload: parts.join(''), contentType: `multipart/form-data; boundary=${b}` };
};
const upload = async (url: string, token: string, filename: string, content: string, fields: Record<string, string> = {}) => {
  const m = multipart(fields, filename, content);
  const res = await h.app.inject({ method: 'POST', url: `/api/v1${url}`, headers: { authorization: `Bearer ${token}`, 'content-type': m.contentType }, payload: m.payload });
  return { status: res.statusCode, text: res.body, body: res.body ? safeJson(res.body) : null };
};
const safeJson = (t: string) => { try { return JSON.parse(t); } catch { return null; } };
const noLeak = (res: { body: unknown; status?: number }) => expect(JSON.stringify(res.body ?? '')).not.toContain(MARK);
const refused = (s: number, what = '') => expect([403, 404], what).toContain(s);

beforeAll(async () => {
  h = await startHarness();
  for (const k of ['cfo', 'gm', 'accountsadmin', 'employee', 'employee2', 'deptmanager', 'deptmanager2', 'factorymanager', 'factorymanager2']) tok[k] = await h.login(k);
  const mk = async (who: string, site: string, summary: string) =>
    h.call('POST', '/documents', { token: tok[who]!, body: { typeCode: 'CDV', siteId: site, summary, amount: '77.00', currency: 'EGP', payload: { payee: `${MARK} payee`, paymentMethod: 'cash', purpose: `${MARK} purpose` } } });
  const b = await mk('employee2', h.sites.F2, `${MARK} summary`);
  docB = b.body.id;
  docBVersion = (await h.call('POST', `/documents/${docB}/submit`, { token: tok.employee2!, body: { version: b.body.version } })).status === 204 ? (await h.call('GET', `/documents/${docB}`, { token: tok.employee2! })).body.version : b.body.version;
  const a = await mk('employee', h.sites.F1, 'A own document');
  docA = a.body.id;
  attB = (await upload(`/documents/${docB}/attachments`, tok.employee2!, 'b-secret.txt', `${MARK} file body`)).body.id;
  msgB = (await h.call('POST', `/documents/${docB}/messages`, { token: tok.employee2!, body: { body: `${MARK} chat line` } })).body.id;
  archB = (await h.call('POST', '/archive/items', { token: tok.accountsadmin!, body: { siteId: h.sites.F2, typeCode: 'CDV', title: `${MARK} archive`, referenceNo: 'B-REF', docDate: '2019-02-10', notes: MARK } })).body.id;
  archFileB = (await upload(`/archive/items/${archB}/files`, tok.accountsadmin!, 'b-archive.txt', `${MARK} archived text`)).body.id;
  await h.pool.query("UPDATE users SET avatar = $2, avatar_mime = 'image/png' WHERE id = $1", [h.ids.employee2, Buffer.from('89504e470d0a1a0a', 'hex')]);
  await h.call('PUT', `/tracking/documents/${docB}/paper`, { token: tok.cfo!, body: { holder: MARK, location: MARK } });
}, 240_000);

afterAll(async () => { await h?.stop(); });

describe('setup is sound (so a pass means something)', () => {
  it('the F2 data exists and the F2 owner and a global account can read it', async () => {
    expect(docB && attB && msgB && archB && archFileB).toBeTruthy();
    expect((await h.call('GET', `/documents/${docB}`, { token: tok.employee2! })).status).toBe(200);
    expect((await h.call('GET', `/documents/${docB}`, { token: tok.cfo! })).status).toBe(200);
    expect((await h.call('GET', `/archive/items/${archB}`, { token: tok.cfo! })).status).toBe(200);
    expect((await h.call('GET', `/users/${h.ids.employee2}/avatar`, { token: tok.cfo!, raw: true })).status).toBe(200);
    expect((await h.call('GET', `/documents?q=${MARK}`, { token: tok.employee2! })).body.items.length).toBeGreaterThan(0);
  });
  it('control: the F1 account sees its own factory', async () => {
    expect((await h.call('GET', `/documents/${docA}`, { token: tok.employee! })).status).toBe(200);
  });
});

for (const who of A_USERS) {
  describe(`F1 ${who} cannot reach F2`, () => {
    const t = () => tok[who]!;
    const call = (m: string, u: string, body?: unknown, raw?: boolean) => h.call(m, u, { token: t(), body, raw });

    it('documents: list, search, filters and export never contain F2 documents', async () => {
      for (const q of ['', `?q=${MARK}`, `?q=${encodeURIComponent('MARK-B')}`, `?siteId=${h.sites.F2}`, '?scope=visible', '?scope=all', '?export=1', `?site=F2`]) {
        const r = await call('GET', `/documents${q}`);
        if (r.status === 200) noLeak(r); else expect([403, 404, 422], `${q} -> ${r.status}`).toContain(r.status);
        if (r.status === 200) expect(JSON.stringify(r.body)).not.toContain(docB);
      }
    });
    it('documents: open, edit, pdf are refused', async () => {
      refused((await call('GET', `/documents/${docB}`)).status);
      refused((await call('PATCH', `/documents/${docB}`, { version: docBVersion, summary: 'edited', amount: '1.00', currency: 'EGP', payload: { payee: 'x' } })).status);
      refused((await call('GET', `/documents/${docB}/pdf`, undefined, true)).status);
    });
    it('documents: creating in the other factory is refused', async () => {
      const r = await call('POST', '/documents', { typeCode: 'CDV', siteId: h.sites.F2, summary: 'sneaky', amount: '1.00', currency: 'EGP', payload: { payee: 'x', paymentMethod: 'cash', purpose: 'x' } });
      refused(r.status);
    });
    it('approvals: every action on an F2 document is refused', async () => {
      for (const action of ['approve', 'return', 'relay', 'receive', 'submit', 'withdraw', 'cancel', 'pay']) {
        const r = await call('POST', `/documents/${docB}/${action}`, { version: docBVersion, note: 'x', toUserId: h.ids.deptmanager });
        expect([403, 404, 422], `${action} -> ${r.status}`).toContain(r.status);
        expect(r.status, `${action} must not succeed`).not.toBe(204);
      }
      const after = await h.call('GET', `/documents/${docB}`, { token: tok.cfo! });
      expect(after.body.version).toBe(docBVersion);
    });
    it('chat: read, post, edit and hide on an F2 document are refused', async () => {
      refused((await call('GET', `/documents/${docB}/messages`)).status);
      refused((await call('POST', `/documents/${docB}/messages`, { body: 'hello' })).status);
      refused((await call('PATCH', `/messages/${msgB}`, { body: 'edit' })).status);
      refused((await call('POST', `/messages/${msgB}/hide`, {})).status);
    });
    it('attachments: list, download and upload on an F2 document are refused', async () => {
      refused((await call('GET', `/documents/${docB}/attachments`)).status);
      refused((await call('GET', `/attachments/${attB}/download`, undefined, true)).status);
      refused((await upload(`/documents/${docB}/attachments`, t(), 'x.txt', 'x')).status);
    });
    it('paper tracking: read, write, custody trail are refused for F2', async () => {
      refused((await call('GET', `/tracking/documents/${docB}/paper`)).status);
      refused((await call('PUT', `/tracking/documents/${docB}/paper`, { holder: 'me', location: 'here' })).status);
      refused((await call('GET', `/tracking/documents/${docB}/trail`)).status);
      for (const u of ['/tracking/stuck', '/tracking/workload']) {
        const r = await call('GET', u);
        if (r.status === 200) noLeak(r); else refused(r.status);
      }
    });
    it('archive: list, content search, detail, file download, by-document, link, import are scoped to F1', async () => {
      for (const q of ['', `?q=${MARK}`, '?q=b-archive.txt', '?q=archived', `?siteId=${h.sites.F2}`]) {
        const r = await call('GET', `/archive/items${q}`);
        if (r.status === 200) { noLeak(r); expect(JSON.stringify(r.body)).not.toContain(archB); } else refused(r.status);
      }
      refused((await call('GET', `/archive/items/${archB}`)).status);
      refused((await call('GET', `/archive/files/${archFileB}/download`, undefined, true)).status);
      const bd = await call('GET', `/archive/by-document/${docB}`);
      if (bd.status === 200) { noLeak(bd); expect(bd.body.items ?? bd.body.links ?? []).toHaveLength(0); } else refused(bd.status);
      refused((await call('POST', `/archive/items/${archB}/links`, { documentNumber: 'CDV-RNF-2026-00001' })).status);
      refused((await call('DELETE', `/archive/items/${archB}`)).status);
      refused((await upload(`/archive/items/${archB}/files`, t(), 'x.txt', 'x')).status);
      refused((await call('POST', '/archive/items', { siteId: h.sites.F2, typeCode: 'CDV', title: 'x', docDate: '2019-01-01' })).status);
      refused((await upload('/archive/import', t(), 'x.zip', 'not a zip', { siteId: h.sites.F2, typeCode: 'CDV', docDate: '2019-01-01' })).status);
    });
    it('audit log, notifications, inbox, dashboards, directory, users never carry F2 data', async () => {
      for (const u of ['/audit-log', '/audit-log?q=MARK-B', '/notifications', '/inbox', '/dashboards/summary', '/directory', '/users', '/dm/contacts', '/dm/conversations', '/access/users']) {
        const r = await call('GET', u);
        if (r.status === 200) noLeak(r); else refused(r.status);
      }
    });
    it('users of the other factory are not listed, readable or reachable', async () => {
      for (const u of ['/directory', '/users', '/dm/contacts']) {
        const r = await call('GET', u);
        if (r.status === 200) {
          const text = JSON.stringify(r.body);
          expect(text, `${u} lists the F2 employee`).not.toContain('Omar Employee');
          expect(text, `${u} lists the F2 department manager`).not.toContain('Mona Department Manager');
          expect(text, `${u} lists the F2 factory manager`).not.toContain('Farah Factory Manager');
        }
      }
      expect((await call('POST', '/dm/conversations', { userId: h.ids.employee2 })).status).toBe(403);
      refused((await call('GET', `/access/users/${h.ids.employee2}/capabilities`)).status);
      refused((await call('GET', `/users/${h.ids.employee2}/avatar`, undefined, true)).status);
      refused((await call('PUT', `/users/${h.ids.employee2}/roles`, { roles: ['cfo'] })).status);
    });
    it('cannot grant itself the other factory', async () => {
      refused((await call('PUT', `/users/${h.ids[who]}/sites`, { siteIds: [h.sites.F1, h.sites.F2] })).status);
      refused((await call('PUT', `/access/users/${h.ids[who]}/capabilities`, { overrides: [{ key: 'visibility.otherFactories', effect: 'allow' }] })).status);
      refused((await call('PATCH', `/sites/${h.sites.F2}`, { active: false })).status);
      refused((await call('POST', '/users', { email: 'x@y.z', fullName: 'X Y', password: 'Correct-Horse-9', siteIds: [h.sites.F2] })).status);
    });
  });
}

describe('public and cross-cutting endpoints', () => {
  it('unauthenticated callers get nothing from protected endpoints', async () => {
    for (const u of [`/documents/${docB}`, '/documents', `/attachments/${attB}/download`, `/archive/items/${archB}`, '/audit-log', '/users', '/directory', `/tracking/documents/${docB}/paper`]) {
      expect((await h.call('GET', u)).status, u).toBe(401);
    }
  });
  it('realtime: the websocket needs a session', async () => {
    const r = await h.app.inject({ method: 'GET', url: '/api/v1/ws' });
    expect([400, 401, 403, 404, 426]).toContain(r.statusCode);
  });
  it('registration-options is public by design and carries nothing but the administrator flag', async () => {
    const r = await h.call('GET', '/auth/registration-options');
    expect(r.status).toBe(200);
    expect(Object.keys(r.body as object).sort()).toEqual(['administratorAvailable']);
    // Not one factory, department, person or document travels on the public answer.
    const text = JSON.stringify(r.body);
    expect(text).not.toContain(MARK);
    expect(text).not.toContain('Omar Employee');
    expect(text).not.toMatch(/BNF|RNF|department|site/i);
  });
  it('an account with no factory assignment sees no documents from either factory', async () => {
    // Accounts are made from inside: an administrator creates one, a second administrator approves it.
    const made = await h.call('POST', '/users', {
      token: tok.cfo!, body: { email: 'new.person@flow.test', fullName: 'New Person', password: 'Correct-Horse-9', roleCodes: ['standard_user'] },
    });
    expect(made.status).toBe(202);
    expect((await h.call('POST', `/privilege-changes/${made.body.privilegeChangeRequestId}/approve`, { token: tok.gm!, body: {} })).status).toBe(200);
    const reg = await h.call('POST', '/auth/login', { body: { email: 'new.person@flow.test', password: 'Correct-Horse-9' } });
    expect(reg.status).toBe(200);
    const token = reg.body.accessToken as string;
    const list = await h.call('GET', '/documents', { token });
    if (list.status === 200) { noLeak(list); expect(JSON.stringify(list.body)).not.toContain(docB); } else refused(list.status);
    refused((await h.call('GET', `/documents/${docB}`, { token })).status);
    refused((await h.call('GET', `/archive/items/${archB}`, { token })).status);
  });
  it('the CFO (global by design) and the F2 owner still reach F2, so the refusals above are scoped, not blanket', async () => {
    expect((await h.call('GET', `/attachments/${attB}/download`, { token: tok.employee2!, raw: true })).status).toBe(200);
    expect((await h.call('GET', `/archive/files/${archFileB}/download`, { token: tok.cfo!, raw: true })).status).toBe(200);
  });
});
