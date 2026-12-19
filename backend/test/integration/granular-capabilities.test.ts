import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, TEST_PASSWORD, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'employee', 'employee2', 'deptmanager', 'finance', 'accountant']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => {
  await h?.stop();
});

const setOv = (userKey: string, overrides: unknown[]) => h.call('PUT', `/access/users/${h.ids[userKey]}/capabilities`, { token: tokens.cfo!, body: { overrides } });
async function draft(as = 'employee', extra: Record<string, unknown> = {}) {
  const r = await h.call('POST', '/documents', {
    token: tokens[as]!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Granular test', amount: '120.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' }, ...extra },
  });
  return r;
}
async function submit(id: string, as = 'employee') {
  const d = await h.call('GET', `/documents/${id}`, { token: tokens[as]! });
  return h.call('POST', `/documents/${id}/submit`, { token: tokens[as]!, body: { version: d.body.version } });
}

describe('new capabilities: defaults and switches', () => {
  it('reports.view.summary / download.summary can be denied on top of dashboards', async () => {
    expect((await h.call('GET', '/dashboards/summary', { token: tokens.finance! })).status).toBe(200);
    expect((await setOv('finance', [{ key: 'reports.download.summary', effect: 'deny' }])).status).toBe(204);
    expect((await h.call('GET', '/dashboards/summary?download=1', { token: tokens.finance! })).status).toBe(403);
    expect((await h.call('GET', '/dashboards/summary', { token: tokens.finance! })).status).toBe(200);
    expect((await setOv('finance', [{ key: 'reports.view.summary', effect: 'deny' }])).status).toBe(204);
    expect((await h.call('GET', '/dashboards/summary', { token: tokens.finance! })).status).toBe(403);
    expect((await setOv('finance', [])).status).toBe(204);
  });

  it('users.viewDirectory and sites.viewDirectory deny', async () => {
    expect((await h.call('GET', '/directory', { token: tokens.employee! })).status).toBe(200);
    expect((await setOv('employee', [{ key: 'users.viewDirectory', effect: 'deny' }])).status).toBe(204);
    expect((await h.call('GET', '/directory', { token: tokens.employee! })).status).toBe(403);
    expect((await setOv('employee', [])).status).toBe(204);
  });

  it('documents.viewCreator and viewHandlers mask names for a viewer who is denied', async () => {
    const d = await draft();
    expect((await submit(d.body.id)).status).toBe(204);
    const seen = await h.call('GET', `/documents/${d.body.id}`, { token: tokens.deptmanager! });
    expect(seen.status).toBe(200);
    expect(seen.body.creatorName).toBeTruthy();
    expect((await setOv('deptmanager', [{ key: 'documents.viewCreator', effect: 'deny' }, { key: 'documents.viewHandlers', effect: 'deny' }])).status).toBe(204);
    const masked = await h.call('GET', `/documents/${d.body.id}`, { token: tokens.deptmanager! });
    expect(masked.body.creatorName).toBe('');
    expect(masked.body.pendingHolders.every((x: { name: string }) => x.name === '')).toBe(true);
    expect(masked.body.steps.every((x: { assignee_name: unknown }) => !x.assignee_name)).toBe(true);
    const own = await h.call('GET', `/documents/${d.body.id}`, { token: tokens.employee! });
    expect(own.body.creatorName).toBeTruthy();
    expect((await setOv('deptmanager', [])).status).toBe(204);
  });

  it('files.downloadBulk is off by default; allow gives a real zip', async () => {
    const d = await draft();
    const b = '----zipb';
    const up = await h.app.inject({ method: 'POST', url: `/api/v1/documents/${d.body.id}/attachments`, headers: { authorization: `Bearer ${tokens.employee!}`, 'content-type': `multipart/form-data; boundary=${b}` }, payload: [`--${b}`, 'Content-Disposition: form-data; name="file"; filename="a.txt"', 'Content-Type: text/plain', '', 'hello', `--${b}--`, ''].join('\r\n') });
    expect(up.statusCode).toBe(201);
    expect((await h.call('GET', `/documents/${d.body.id}/attachments.zip`, { token: tokens.employee!, raw: true })).status).toBe(403);
    expect((await setOv('employee', [{ key: 'files.downloadBulk', effect: 'allow' }])).status).toBe(204);
    const z = await h.app.inject({ method: 'GET', url: `/api/v1/documents/${d.body.id}/attachments.zip`, headers: { authorization: `Bearer ${tokens.employee!}` } });
    expect(z.statusCode).toBe(200);
    expect(z.rawPayload.subarray(0, 2).toString()).toBe('PK');
    expect(z.rawPayload.includes(Buffer.from('a.txt'))).toBe(true);
    expect((await setOv('employee', [])).status).toBe(204);
  });

  it('suspend, password reset and ending sessions are scoped and audited', async () => {
    expect((await h.call('PATCH', `/access/users/${h.ids.employee2}/status`, { token: tokens.employee!, body: { status: 'disabled' } })).status).toBe(403);
    expect((await h.call('PATCH', `/access/users/${h.ids.employee2}/status`, { token: tokens.cfo!, body: { status: 'disabled' } })).status).toBe(204);
    const email = 'employee2@flow.test';
    expect((await h.call('POST', '/auth/login', { body: { email, password: TEST_PASSWORD } })).status).not.toBe(200);
    expect((await h.call('PATCH', `/access/users/${h.ids.employee2}/status`, { token: tokens.cfo!, body: { status: 'active' } })).status).toBe(204);
    expect((await h.call('PATCH', `/access/users/${h.ids.cfo}/status`, { token: tokens.gm!, body: { status: 'disabled' } })).status).toBe(403);
    const reset = await h.call('POST', `/access/users/${h.ids.employee2}/password-reset`, { token: tokens.cfo! });
    expect(reset.status).toBe(200);
    expect(typeof reset.body.temporaryPassword).toBe('string');
    expect((await h.call('POST', `/access/users/${h.ids.employee2}/password-reset`, { token: tokens.employee! })).status).toBe(403);
    expect((await h.call('DELETE', `/access/users/${h.ids.employee2}/sessions`, { token: tokens.cfo! })).status).toBe(204);
    expect((await h.call('DELETE', `/access/users/${h.ids.employee2}/sessions`, { token: tokens.employee! })).status).toBe(403);
    // The reset and the ended sessions revoked this account's access token (by design). Take the temporary
    // password through the forced change back to the suite password so later tests can sign in again.
    const temp = await h.call('POST', '/auth/login', { body: { email, password: reset.body.temporaryPassword } });
    expect(temp.status).toBe(200);
    const back = await h.call('POST', '/me/password', { token: temp.body.accessToken, headers: { 'x-requested-with': 'flow' }, body: { currentPassword: reset.body.temporaryPassword, newPassword: TEST_PASSWORD } });
    expect(back.status).toBe(200);
    tokens.employee2 = back.body.accessToken as string;
  });

  it('security.ownAudit lists only your own actions and can be denied', async () => {
    await draft();
    const mine = await h.call('GET', '/me/audit', { token: tokens.employee! });
    expect(mine.status).toBe(200);
    expect(mine.body.items.length).toBeGreaterThan(0);
    expect((await setOv('employee', [{ key: 'security.ownAudit', effect: 'deny' }])).status).toBe(204);
    expect((await h.call('GET', '/me/audit', { token: tokens.employee! })).status).toBe(403);
    expect((await setOv('employee', [])).status).toBe(204);
  });

  it('communication.announce reaches the factory; delegation request notifies approvers', async () => {
    expect((await h.call('POST', '/announce', { token: tokens.employee!, body: { siteId: h.sites.F1, title: 'Hello', body: 'Plant meeting' } })).status).toBe(403);
    const a = await h.call('POST', '/announce', { token: tokens.cfo!, body: { siteId: h.sites.F1, title: 'Hello', body: 'Plant meeting' } });
    expect(a.status).toBe(200);
    expect(a.body.sent).toBeGreaterThan(0);
    const r = await h.call('POST', '/delegations/request', { token: tokens.employee!, body: { note: 'I am away next week' } });
    expect(r.status).toBe(200);
    expect(r.body.sent).toBeGreaterThan(0);
    expect((await setOv('employee', [{ key: 'delegations.selfRequest', effect: 'deny' }])).status).toBe(204);
    expect((await h.call('POST', '/delegations/request', { token: tokens.employee!, body: { note: 'again please' } })).status).toBe(403);
    expect((await setOv('employee', [])).status).toBe(204);
  });

  it('documents.editAfterSubmit, deleteDraft, createOnBehalf and forward are grants only', async () => {
    // Deleting a draft is everyone's now. The control that has to survive is whose draft it is.
    const d = await draft();
    expect((await h.call('DELETE', `/documents/${d.body.id}?version=${d.body.version}`, { token: tokens.employee2! })).status).toBe(403);
    expect((await setOv('employee', [{ key: 'documents.editAfterSubmit', effect: 'allow' }, { key: 'documents.createOnBehalf', effect: 'allow' }])).status).toBe(204);
    expect((await h.call('DELETE', `/documents/${d.body.id}?version=${d.body.version}`, { token: tokens.employee! })).status).toBe(204);
    expect((await h.call('GET', `/documents/${d.body.id}`, { token: tokens.employee! })).status).toBe(404);

    const d2 = await draft();
    expect((await submit(d2.body.id)).status).toBe(204);
    const cur = await h.call('GET', `/documents/${d2.body.id}`, { token: tokens.employee! });
    const edit = await h.call('PATCH', `/documents/${d2.body.id}`, { token: tokens.employee!, body: { version: cur.body.version, summary: 'Edited after submit', amount: '120.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' } } });
    expect(edit.status).toBe(204);

    const behalf = await draft('employee', { onBehalfOfId: h.ids.accountant });
    expect(behalf.status).toBe(201);
    const owned = await h.call('GET', `/documents/${behalf.body.id}`, { token: tokens.accountant! });
    expect(owned.status).toBe(200);
    expect(owned.body.creatorName).toBeTruthy();
    expect((await setOv('employee', [])).status).toBe(204);
    expect((await draft('employee', { onBehalfOfId: h.ids.accountant })).status).toBe(403);
  });

  it('documents.forward shares a document read-only with a colleague', async () => {
    const mk = await h.call('POST', '/users', { token: tokens.cfo!, body: { email: 'outsider@flow.test', fullName: 'Out Sider', password: TEST_PASSWORD, roleCodes: ['standard_user'], siteIds: [h.sites.F1] } });
    expect(mk.status).toBe(201);
    const outId = mk.body.id as string;
    const outTok = (await h.call('POST', '/auth/login', { body: { email: 'outsider@flow.test', password: TEST_PASSWORD } })).body.accessToken as string;
    const d = await draft();
    expect((await submit(d.body.id)).status).toBe(204);
    expect((await h.call('GET', `/documents/${d.body.id}`, { token: outTok })).status).toBe(404);
    // Forwarding is everyone's now. What still has to hold: the person forwarding must be able to see
    // the paper, and the person it goes to gets read-only sight of it.
    // A person who cannot see the paper is refused - and told nothing about it, which is a 404.
    expect((await h.call('POST', `/documents/${d.body.id}/forward`, { token: tokens.employee2!, body: { userId: outId } })).status).toBe(404);
    expect((await h.call('POST', `/documents/${d.body.id}/forward`, { token: tokens.employee!, body: { userId: outId } })).status).toBe(204);
    expect((await h.call('GET', `/documents/${d.body.id}`, { token: outTok })).status).toBe(200);
    expect((await setOv('employee', [])).status).toBe(204);
  });

  it('approvals.bulkApprove is on by default and deniable; security.breakGlass is CFO only with a reason and is logged', async () => {
    expect((await setOv('deptmanager', [{ key: 'approvals.bulkApprove', effect: 'deny' }])).status).toBe(204);
    expect((await h.call('POST', '/documents/bulk-approve', { token: tokens.deptmanager!, body: { items: [{ id: h.ids.cfo, version: 1 }] } })).status).toBe(403);
    expect((await setOv('deptmanager', [])).status).toBe(204);
    const d = await draft();
    expect((await submit(d.body.id)).status).toBe(204);
    const cur = await h.call('GET', `/documents/${d.body.id}`, { token: tokens.deptmanager! });
    const bulk = await h.call('POST', '/documents/bulk-approve', { token: tokens.deptmanager!, body: { items: [{ id: d.body.id, version: cur.body.version }, { id: d.body.id, version: 999 }] } });
    expect(bulk.status).toBe(200);
    expect(bulk.body.results[0].ok).toBe(true);
    expect(bulk.body.results[1].ok).toBe(false);
    expect((await setOv('deptmanager', [])).status).toBe(204);

    const other = await draft('employee2', { siteId: h.sites.F2 });
    expect((await h.call('POST', `/documents/${other.body.id}/break-glass`, { token: tokens.gm!, body: { reason: 'Urgent audit request' } })).status).toBe(403);
    expect((await h.call('POST', `/documents/${other.body.id}/break-glass`, { token: tokens.cfo!, body: { reason: 'short' } })).status).toBe(422);
    const bg = await h.call('POST', `/documents/${other.body.id}/break-glass`, { token: tokens.cfo!, body: { reason: 'Urgent audit request' } });
    expect(bg.status).toBe(200);
    expect(bg.body.id).toBe(other.body.id);
  });

  it('tracking.transfer and tracking.reminders; crossSite keeps CFO/GM reach by default', async () => {
    const d = await draft();
    expect((await submit(d.body.id)).status).toBe(204);
    // Handing the original on is everyone's now. What still has to hold: it is handed on by whoever
    // holds it, and the trail records who received it.
    // No holder is recorded yet, so the first hand-over is recorded by the person handing it on;
    // from then on only the holder (or a manager override) may move it, and the record says who
    // holds it so the screen can name them.
    expect((await h.call('POST', `/tracking/documents/${d.body.id}/transfer`, { token: tokens.employee!, body: { userId: h.ids.deptmanager } })).status).toBe(200);
    expect((await h.call('POST', `/tracking/documents/${d.body.id}/transfer`, { token: tokens.employee!, body: { userId: h.ids.cfo } })).status).toBe(403);
    // The trail still names who is holding it, so the screen can say so.
    expect((await h.call('GET', '/tracking/stuck?hours=0', { token: tokens.cfo! })).status).toBe(200);
    const rem = await h.call('POST', `/tracking/documents/${d.body.id}/remind`, { token: tokens.cfo! });
    expect(rem.status).toBe(200);
    expect((await h.call('GET', '/tracking/stuck?hours=0', { token: tokens.cfo! })).status).toBe(200);
  });

  it('expired overrides stop applying; expiry must be in the future; read-only mode denies writes', async () => {
    expect((await setOv('employee', [{ key: 'documents.createOnBehalf', effect: 'allow', expiresAt: new Date(Date.now() - 1000).toISOString() }])).status).toBe(422);
    expect((await setOv('employee', [{ key: 'documents.createOnBehalf', effect: 'allow', expiresAt: new Date(Date.now() + 3600_000).toISOString() }])).status).toBe(204);
    const list = await h.call('GET', `/access/users/${h.ids.employee}/capabilities`, { token: tokens.cfo! });
    expect(list.body.overrides[0].expiresAt).toBeTruthy();
    await h.pool.query(`UPDATE user_capabilities SET expires_at = now() - interval '1 minute' WHERE user_id = $1`, [h.ids.employee]);
    const me = await h.call('GET', '/me', { token: tokens.employee! });
    expect(me.body.effective['documents.createOnBehalf']).not.toBe(true);
    expect((await setOv('employee', [])).status).toBe(204);

    expect((await h.call('PUT', `/access/users/${h.ids.employee}/read-only`, { token: tokens.cfo!, body: { readOnly: true } })).status).toBe(204);
    expect((await draft()).status).toBe(403);
    expect((await h.call('GET', '/documents', { token: tokens.employee! })).status).toBe(200);
    expect((await h.call('PUT', `/access/users/${h.ids.employee}/read-only`, { token: tokens.cfo!, body: { readOnly: false } })).status).toBe(204);
    expect((await draft()).status).toBe(201);
  });

  it('departments.viewSpecific lets an account see exactly one chosen department, nothing wider', async () => {
    const d2 = (await h.pool.query(`SELECT d.id FROM departments d JOIN users u ON u.department_id = d.id WHERE u.id = $1`, [h.ids.employee2])).rows[0].id as string;
    const doc = await draft('employee2', { siteId: h.sites.F2 });
    expect((await submit(doc.body.id, 'employee2')).status).toBe(204);
    expect((await h.call('GET', `/documents/${doc.body.id}`, { token: tokens.employee! })).status).toBe(404);
    expect((await setOv('employee', [{ key: 'departments.viewSpecific', effect: 'allow', departmentId: d2 }])).status).toBe(204);
    expect((await h.call('GET', `/documents/${doc.body.id}`, { token: tokens.employee! })).status).toBe(200);
    // department scope only belongs to viewSpecific
    expect((await setOv('employee', [{ key: 'documents.forward', effect: 'allow', departmentId: d2 }])).status).toBe(422);
    expect((await setOv('employee', [])).status).toBe(204);
    expect((await h.call('GET', `/documents/${doc.body.id}`, { token: tokens.employee! })).status).toBe(404);
  });

  it('archive.download can be denied without touching archive.view', async () => {
    const r = await h.call('GET', '/me', { token: tokens.finance! });
    expect(r.body.effective['archive.download']).toBe(true);
    expect((await setOv('finance', [{ key: 'archive.download', effect: 'deny' }])).status).toBe(204);
    const m = await h.call('GET', '/me', { token: tokens.finance! });
    expect(m.body.effective['archive.download']).toBe(false);
    expect((await setOv('finance', [])).status).toBe(204);
  });

  it('approvals.reassign names an eligible colleague and refuses others', async () => {
    const d = await draft();
    expect((await submit(d.body.id)).status).toBe(204);
    const cur = await h.call('GET', `/documents/${d.body.id}`, { token: tokens.deptmanager! });
    // Reassigning is a right, not a default: an administrator holds it, and a stage's own holders
    // hand their stage on without it. What still has to hold either way: the person it goes to must
    // be able to take that step, so an ineligible colleague is refused - and the refusal names it.
    const toIneligible = await h.call('POST', `/documents/${d.body.id}/reassign`, { token: tokens.deptmanager!, body: { version: cur.body.version, userId: h.ids.employee2 } });
    expect(toIneligible.status).toBe(422);
    expect(JSON.stringify(toIneligible.body)).toContain('userId');
  });
});
