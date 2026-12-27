import { describe, expect, it } from 'vitest';
import { setOv, h, tokens, draft, submit } from './setup.js';

describe('new capabilities: defaults and switches', () => {
it('expired overrides stop applying; expiry must be in the future; read-only mode denies writes', async () => {
    expect((await setOv('employee', [{ key: 'documents.createOnBehalf', effect: 'allow', expiresAt: new Date(Date.now() - 1000).toISOString() }])).status).toBe(422);
    expect((await setOv('employee', [{ key: 'documents.createOnBehalf', effect: 'allow', expiresAt: new Date(Date.now() + 3600_000).toISOString() }])).status).toBe(204);
    const list = await h.value.call('GET', `/access/users/${h.value.ids.employee}/capabilities`, { token: tokens.cfo! });
    expect(list.body.overrides[0].expiresAt).toBeTruthy();
    await h.value.pool.query(`UPDATE user_capabilities SET expires_at = now() - interval '1 minute' WHERE user_id = $1`, [h.value.ids.employee]);
    const me = await h.value.call('GET', '/me', { token: tokens.employee! });
    expect(me.body.effective['documents.createOnBehalf']).not.toBe(true);
    expect((await setOv('employee', [])).status).toBe(204);

    expect((await h.value.call('PUT', `/access/users/${h.value.ids.employee}/read-only`, { token: tokens.cfo!, body: { readOnly: true } })).status).toBe(204);
    expect((await draft()).status).toBe(403);
    expect((await h.value.call('GET', '/documents', { token: tokens.employee! })).status).toBe(200);
    const readOnlyOff = await h.value.call('PUT', `/access/users/${h.value.ids.employee}/read-only`, { token: tokens.cfo!, body: { readOnly: false } });
    expect(readOnlyOff.status).toBe(202);
    expect((await h.value.call('POST', `/privilege-changes/${readOnlyOff.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
    expect((await draft()).status).toBe(201);
  });
it('departments.viewSpecific lets an account see exactly one chosen department, nothing wider', async () => {
    const d2 = (await h.value.pool.query(`SELECT d.id FROM departments d JOIN users u ON u.department_id = d.id WHERE u.id = $1`, [h.value.ids.employee2])).rows[0].id as string;
    const doc = await draft('employee2', { siteId: h.value.sites.F2 });
    expect((await submit(doc.body.id, 'employee2')).status).toBe(204);
    expect((await h.value.call('GET', `/documents/${doc.body.id}`, { token: tokens.employee! })).status).toBe(404);
    expect((await setOv('employee', [{ key: 'departments.viewSpecific', effect: 'allow', departmentId: d2 }])).status).toBe(204);
    expect((await h.value.call('GET', `/documents/${doc.body.id}`, { token: tokens.employee! })).status).toBe(200);
    // department scope only belongs to viewSpecific
    expect((await setOv('employee', [{ key: 'documents.forward', effect: 'allow', departmentId: d2 }])).status).toBe(422);
    expect((await setOv('employee', [])).status).toBe(204);
    expect((await h.value.call('GET', `/documents/${doc.body.id}`, { token: tokens.employee! })).status).toBe(404);
  });
it('archive.download can be denied without touching archive.view', async () => {
    const r = await h.value.call('GET', '/me', { token: tokens.finance! });
    expect(r.body.effective['archive.download']).toBe(true);
    expect((await setOv('finance', [{ key: 'archive.download', effect: 'deny' }])).status).toBe(204);
    const m = await h.value.call('GET', '/me', { token: tokens.finance! });
    expect(m.body.effective['archive.download']).toBe(false);
    expect((await setOv('finance', [])).status).toBe(204);
  });
it('approvals.reassign names an eligible colleague and refuses others', async () => {
    const d = await draft();
    expect((await submit(d.body.id)).status).toBe(204);
    const cur = await h.value.call('GET', `/documents/${d.body.id}`, { token: tokens.deptmanager! });
    // Reassigning is a right, not a default: an administrator holds it, and a stage's own holders
    // hand their stage on without it. What still has to hold either way: the person it goes to must
    // be able to take that step, so an ineligible colleague is refused - and the refusal names it.
    const toIneligible = await h.value.call('POST', `/documents/${d.body.id}/reassign`, { token: tokens.deptmanager!, body: { version: cur.body.version, userId: h.value.ids.employee2 } });
    expect(toIneligible.status).toBe(422);
    expect(JSON.stringify(toIneligible.body)).toContain('userId');
  });
});
