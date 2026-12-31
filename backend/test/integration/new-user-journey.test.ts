import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
beforeAll(async () => { h = await startHarness(); }, 180_000);
afterAll(async () => { await h?.stop(); });

describe('new account journey (the one the mobile app walks)', () => {
  it('an administrator creates the account, it sees nothing, gets access, sees documents without custody data, gets tracking.view and sees custody data', async () => {
    const cfo = await h.login('cfo');
    const gm = await h.login('gm');
    const employee = await h.login('employee');
    const doc = await h.call('POST', '/documents', { token: employee, body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Journey doc', amount: '10.00', currency: 'EGP', payload: { payee: 'x', paymentMethod: 'cash', purpose: 'x' } } });
    await h.call('POST', `/documents/${doc.body.id}/submit`, { token: employee, body: { version: doc.body.version } });
    const dep = (await h.pool.query(`SELECT d.id FROM departments d JOIN sites s ON s.id = d.site_id WHERE s.code = 'BNF' ORDER BY d.name_en LIMIT 1`)).rows[0].id as string;
    // Every account is created by an administrator from inside now; the person never signs up.
    const made = await h.call('POST', '/users', {
      token: cfo,
      body: { email: 'sara@flow.test', fullName: 'Sara Newuser', password: 'Correct-Horse-9', roleCodes: ['standard_user'], departmentId: dep, siteIds: [h.sites.F1] },
    });
    expect(made.status).toBe(202);
    expect((await h.call('POST', `/privilege-changes/${made.body.privilegeChangeRequestId}/approve`, { token: gm, body: {} })).status).toBe(200);
    const reg = await h.call('POST', '/auth/login', { body: { email: 'sara@flow.test', password: 'Correct-Horse-9' } });
    expect(reg.status).toBe(200);
    const t = reg.body.accessToken as string;
    const me0 = await h.call('GET', '/me', { token: t });
    const userId = me0.body.id ?? me0.body.user?.id;
    const l0 = await h.call('GET', '/documents', { token: t });
    expect(l0.body.items).toHaveLength(0);
    expect(me0.body.roles).toEqual(['standard_user']);
    expect(me0.body.sites).toHaveLength(1);
    // an admin grants factory 1 and the voucher type; the account may now file its own document
    const accessGrant = await h.call('PUT', `/access/users/${userId}`, { token: cfo, body: { typeCodes: ['CDV'], siteIds: [h.sites.F1] } });
    expect(accessGrant.status).toBe(202);
    expect((await h.call('POST', `/privilege-changes/${accessGrant.body.privilegeChangeRequestId}/approve`, { token: gm, body: {} })).status).toBe(200);
    const own = await h.call('POST', '/documents', { token: t, body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Sara own voucher', amount: '5.00', currency: 'EGP', payload: { payee: 'x', paymentMethod: 'cash', purpose: 'x' } } });
    expect(own.status).toBe(201);
    await h.call('POST', `/documents/${own.body.id}/submit`, { token: t, body: { version: own.body.version } });
    const l1 = await h.call('GET', '/documents', { token: t });
    expect(l1.body.items.map((d: { id: string }) => d.id)).toEqual([own.body.id]); // only her own document, never the other F1 documents
    expect(JSON.stringify(l1.body)).not.toContain('Journey doc');
    // without tracking.view: no custody data and the server refuses it
    expect((await h.call('GET', `/tracking/documents/${own.body.id}/paper`, { token: t })).status).toBe(403);
    expect((await h.call('GET', `/tracking/documents/${own.body.id}/trail`, { token: t })).status).toBe(403);
    // the admin grants tracking.view: custody data now opens, only for the factories she can see
    const capGrant = await h.call('PUT', `/access/users/${userId}/capabilities`, { token: cfo, body: { overrides: [{ key: 'tracking.view', effect: 'allow' }] } });
    expect(capGrant.status).toBe(202);
    expect((await h.call('POST', `/privilege-changes/${capGrant.body.privilegeChangeRequestId}/approve`, { token: gm, body: {} })).status).toBe(200);
    expect((await h.call('GET', `/tracking/documents/${own.body.id}/trail`, { token: t })).status).toBe(200);
    // tracking.view is by design factory-wide: she sees custody of F1 documents, never of F2
    const e2 = await h.login('employee2');
    const f2 = await h.call('POST', '/documents', { token: e2, body: { typeCode: 'CDV', siteId: h.sites.F2, summary: 'F2 voucher', amount: '5.00', currency: 'EGP', payload: { payee: 'x', paymentMethod: 'cash', purpose: 'x' } } });
    await h.call('POST', `/documents/${f2.body.id}/submit`, { token: e2, body: { version: f2.body.version } });
    expect([403, 404]).toContain((await h.call('GET', `/tracking/documents/${f2.body.id}/trail`, { token: t })).status);
    // she cannot approve her own document
    expect((await h.call('POST', `/documents/${own.body.id}/approve`, { token: t, body: { version: 2 } })).status).toBe(403);
  });
});
