import { describe, expect, it } from 'vitest';
import { h, tokens, PNG, draftBody } from './registration-access-grants.js';

describe('profile and photo', () => {
  it('updates name and details, stores a photo, serves it to other users, rejects non-images', async () => {
    const me = await h.value.call('GET', '/me', { token: tokens.employee! });
    expect((await h.value.call('PATCH', '/me', { token: tokens.employee!, body: { fullName: 'Edited Employee', jobTitle: 'Planner', phone: '+20 100 000 0000' } })).status).toBe(204);
    const after = await h.value.call('GET', '/me', { token: tokens.employee! });
    expect(after.body).toMatchObject({ fullName: 'Edited Employee', jobTitle: 'Planner', hasAvatar: false });

    const fd = new FormData();
    fd.append('file', new Blob([PNG], { type: 'image/png' }), 'me.png');
    const up = await h.value.app.inject({ method: 'POST', url: '/api/v1/me/avatar', headers: { authorization: `Bearer ${tokens.employee!}` }, payload: fd });
    expect(up.statusCode).toBe(204);
    const got = await h.value.app.inject({ method: 'GET', url: `/api/v1/users/${me.body.id}/avatar`, headers: { authorization: `Bearer ${tokens.cfo!}` } });
    expect(got.statusCode).toBe(200);
    expect(got.headers['content-type']).toBe('image/png');

    const bad = new FormData();
    bad.append('file', new Blob(['<html>not an image</html>'], { type: 'image/png' }), 'x.png');
    const rej = await h.value.app.inject({ method: 'POST', url: '/api/v1/me/avatar', headers: { authorization: `Bearer ${tokens.employee!}` }, payload: bad });
    expect(rej.statusCode).toBe(422);

    const dir = await h.value.call('GET', '/directory', { token: tokens.deptmanager! });
    const entry = dir.body.items.find((u: { id: string }) => u.id === me.body.id);
    expect(entry).toMatchObject({ fullName: 'Edited Employee', hasAvatar: true });
    expect(entry.email).toBeUndefined();
  });
});

describe('document type admin', () => {
  const base = {
    nameEn: 'Travel Request', nameAr: 'طلب سفر', creatorRoles: ['standard_user'], amountRequired: true, minAttachments: 1, enabled: true, terminalState: 'APPROVED',
    fields: [{ key: 'destination', type: 'text', required: true, labelKey: 'custom.destination', labelEn: 'Destination', labelAr: 'الوجهة' }],
    steps: [
      { roleCode: 'dept_manager', resolver: 'creator_department_manager', actionKind: 'approve' },
      { roleCode: 'accounts_manager', resolver: 'fixed_role', actionKind: 'approve' },
    ],
  };

  it('is CFO and GM only', async () => {
    for (const k of ['employee', 'finance', 'deptmanager']) expect((await h.value.call('GET', '/admin/document-types', { token: tokens[k]! })).status).toBe(403);
    expect((await h.value.call('POST', '/admin/document-types', { token: tokens.finance!, body: { ...base, code: 'TRV' } })).status).toBe(403);
    expect((await h.value.call('GET', '/admin/document-types', { token: tokens.gm! })).status).toBe(200);
  });

  it('a new type runs through the cycle the CFO defined, and needs its required attachment', async () => {
    const c = await h.value.call('POST', '/admin/document-types', { token: tokens.cfo!, body: { ...base, code: 'TRV' } });
    expect(c.status).toBe(201);
    // Zero access by default: the employee needs an explicit grant for the new type first.
    const empId = (await h.value.call('GET', '/me', { token: tokens.employee! })).body.id;
    const empGrant = await h.value.call('PUT', `/access/users/${empId}`, { token: tokens.cfo!, body: { typeCodes: ['CDV', 'PCV', 'PR', 'TRV'], siteIds: [h.value.sites.F1] } });
    expect(empGrant.status).toBe(202);
    expect((await h.value.call('POST', `/privilege-changes/${empGrant.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
    const types = await h.value.call('GET', '/document-types', { token: tokens.employee! });
    expect(types.body.items.map((x: { code: string }) => x.code)).toContain('TRV');
    const d = await h.value.call('POST', '/documents', { token: tokens.employee!, body: draftBody('TRV', { destination: 'Cairo' }) });
    expect(d.status).toBe(201);
    const id = d.body.id as string;
    const submit = () => h.value.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: d.body.version } });
    expect((await submit()).status).toBe(422);
    const fd = new FormData();
    fd.append('file', new Blob([PNG], { type: 'image/png' }), 'ticket.png');
    const up = await h.value.app.inject({ method: 'POST', url: `/api/v1/documents/${id}/attachments`, headers: { authorization: `Bearer ${tokens.employee!}` }, payload: fd });
    expect(up.statusCode).toBe(201);
    expect((await submit()).status).toBe(204);
    const mine0 = await h.value.call('GET', '/documents?scope=mine', { token: tokens.employee! });
    const row = mine0.body.items.find((x: { id: string }) => x.id === id);
    expect(row.stepTotal).toBe(2);
    expect(row.stepRole).toBe('dept_manager');
  });

  it('editing the cycle keeps in-flight documents on the cycle they started with', async () => {
    const list = await h.value.call('GET', '/admin/document-types', { token: tokens.cfo! });
    const trv = list.body.items.find((x: { code: string }) => x.code === 'TRV');
    expect(trv.inFlight).toBeGreaterThan(0);
    const upd = await h.value.call('PUT', `/admin/document-types/${trv.id}`, {
      token: tokens.cfo!,
      body: { ...base, steps: [...base.steps, { roleCode: 'finance_manager', resolver: 'fixed_role', actionKind: 'approve' }] },
    });
    expect(upd.status).toBe(200);
    expect(upd.body.newWorkflowVersion).toBe(true);
    const mine = await h.value.call('GET', '/documents?scope=mine', { token: tokens.employee! });
    const old = mine.body.items.find((x: { typeCode: string }) => x.typeCode === 'TRV');
    expect(old.stepTotal).toBe(2);
    const fresh = await h.value.call('POST', '/documents', { token: tokens.employee!, body: draftBody('TRV', { destination: 'Alex' }) });
    const fd = new FormData();
    fd.append('file', new Blob([PNG], { type: 'image/png' }), 't.png');
    await h.value.app.inject({ method: 'POST', url: `/api/v1/documents/${fresh.body.id}/attachments`, headers: { authorization: `Bearer ${tokens.employee!}` }, payload: fd });
    await h.value.call('POST', `/documents/${fresh.body.id}/submit`, { token: tokens.employee!, body: { version: fresh.body.version } });
    const mine2 = await h.value.call('GET', '/documents?scope=mine', { token: tokens.employee! });
    expect(mine2.body.items.find((x: { id: string }) => x.id === fresh.body.id).stepTotal).toBe(3);
  });

  it('validates input and records an audit entry', async () => {
    expect((await h.value.call('POST', '/admin/document-types', { token: tokens.cfo!, body: { ...base, code: 'trv' } })).status).toBe(422);
    expect((await h.value.call('POST', '/admin/document-types', { token: tokens.cfo!, body: { ...base, code: 'TRV' } })).status).toBe(409);
    expect((await h.value.call('POST', '/admin/document-types', { token: tokens.cfo!, body: { ...base, code: 'BAD', steps: [] } })).status).toBe(422);
    expect((await h.value.call('POST', '/admin/document-types', { token: tokens.cfo!, body: { ...base, code: 'BAD', steps: [{ roleCode: 'accountant', resolver: 'creator_department_manager', actionKind: 'approve' }] } })).status).toBe(422);
    const n = await h.value.pool.query(`SELECT count(*)::int AS n FROM audit_log WHERE entity = 'document_type'`);
    expect(n.rows[0].n).toBeGreaterThanOrEqual(2);
  });

  it('a disabled type disappears from the creation list', async () => {
    const list = await h.value.call('GET', '/admin/document-types', { token: tokens.cfo! });
    const trv = list.body.items.find((x: { code: string }) => x.code === 'TRV');
    expect((await h.value.call('PUT', `/admin/document-types/${trv.id}`, { token: tokens.cfo!, body: { ...base, enabled: false, steps: trv.steps.map((s: Record<string, string>) => ({ roleCode: s.roleCode, resolver: s.resolver, actionKind: s.actionKind })) } })).status).toBe(200);
    const types = await h.value.call('GET', '/document-types', { token: tokens.employee! });
    expect(types.body.items.map((x: { code: string }) => x.code)).not.toContain('TRV');
  });
});
