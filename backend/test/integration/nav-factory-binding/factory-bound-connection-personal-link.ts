import { describe, expect, it } from 'vitest';
import { boundConnection, h, tokens, navBase, code, setCompanyAddress } from './setup.js';

describe('a factory-bound connection is a personal link', () => {
it('each person links their own account per factory they reach, and no other', async () => {
    // The company address is set once by an administrator before anyone links their own account.
    await setCompanyAddress();
    // The BNF-only employee links their own NAV user to BNF without being an
    // integration administrator, adds its source and tests it themselves.
    const mine = await boundConnection(h.value.sites.F1, tokens.employee!);
    const source = await h.value.call('POST', `/integrations/${mine}/sources`, {
      token: tokens.employee!,
      body: { kind: 'odata', name: 'Invoices', serviceUrl: navBase.value, entitySet: "Company('BNF')/Purchase_Invoice", top: 10, keyField: 'No', headers: {}, authMode: 'basic', authUsername: 'employee.nav', secret: 'own-key' },
    });
    expect(source.status, JSON.stringify(source.body)).toBe(201);
    const tested = await h.value.call('POST', `/integrations/${mine}/sources/${source.body.id}/test`, { token: tokens.employee! });
    expect(tested.status, JSON.stringify(tested.body)).toBe(200);
    expect(tested.body.diagnosis).toBe('ok');

    // The same employee cannot link RNF, and cannot create a company
    // (unbound) connection: that stays with integration administrators.
    const otherFactory = await h.value.call('POST', '/integrations', {
      token: tokens.employee!,
      body: { code: code(), nameEn: 'Navision bound', nameAr: 'نافيجن', enabled: true, siteId: h.value.sites.F2 },
    });
    expect(otherFactory.status).toBeGreaterThanOrEqual(400);
    const unbound = await h.value.call('POST', '/integrations', {
      token: tokens.employee!,
      body: { code: code(), nameEn: 'Company link', nameAr: 'نافيجن', enabled: true },
    });
    expect(unbound.status).toBe(403);

    // The accountant reaches both factories, so they link one per factory.
    await boundConnection(h.value.sites.F1, tokens.accountant!);
    await boundConnection(h.value.sites.F2, tokens.accountant!);
  });
it('a personal link cannot be shared, listed or used by anybody else', async () => {
    await setCompanyAddress();
    const id = await boundConnection(h.value.sites.F1, tokens.employee!);
    const source = await h.value.call('POST', `/integrations/${id}/sources`, {
      token: tokens.employee!,
      body: { kind: 'odata', name: 'Invoices', serviceUrl: navBase.value, entitySet: "Company('BNF')/Purchase_Invoice", top: 10, keyField: 'No', headers: {}, authMode: 'basic', authUsername: 'employee.nav', secret: 'own-key' },
    });
    expect(source.status).toBe(201);
    for (const body of [
      { subjectKind: 'user', userId: h.value.ids.accountant },
      { subjectKind: 'site', siteId: h.value.sites.F1 },
      { subjectKind: 'site', siteId: h.value.sites.F2 },
    ]) {
      const share = await h.value.call('POST', `/integrations/${id}/shares`, { token: tokens.employee!, body });
      expect(share.status, JSON.stringify(body)).toBeGreaterThanOrEqual(400);
    }
    // Not even a colleague in the same factory, nor the CFO, reads through it.
    for (const token of [tokens.accountant!, tokens.cfo!]) {
      const listed = await h.value.call('GET', `/integrations/${id}/sources`, { token });
      expect(listed.status).toBe(404);
      const pulled = await h.value.call('POST', `/integrations/${id}/sources/${source.body.id}/pull`, { token });
      expect(pulled.status).toBe(404);
    }
    const usable = await h.value.call('GET', '/integrations/usable', { token: tokens.accountant! });
    expect(usable.body.items.some((c: { id: string }) => c.id === id)).toBe(false);
  });
it('a mapping on a personal link names its factory only, and only the owner pull mapping', async () => {
    const id = await boundConnection(h.value.sites.F1);
    const type = (await h.value.pool.query("SELECT code FROM document_types WHERE code = 'PR'")).rows[0];
    const wrongMapping = await h.value.call('POST', `/integrations/${id}/mappings`, {
      token: tokens.cfo!,
      body: { targetKind: 'create_document', typeCode: type.code, siteId: h.value.sites.F2, createdByUserId: h.value.ids.cfo },
    });
    expect(wrongMapping.status).toBeGreaterThanOrEqual(400);
    const rightMapping = await h.value.call('POST', `/integrations/${id}/mappings`, {
      token: tokens.cfo!,
      body: { targetKind: 'create_document', typeCode: type.code, siteId: h.value.sites.F1, createdByUserId: h.value.ids.cfo },
    });
    expect(rightMapping.status, JSON.stringify(rightMapping.body)).toBe(201);

    // A non-administrator owner may add only their own pull mapping.
    const mine = await boundConnection(h.value.sites.F1, tokens.employee!);
    const pushRule = await h.value.call('POST', `/integrations/${mine}/mappings`, {
      token: tokens.employee!,
      body: { targetKind: 'push_document', typeCode: type.code, siteId: h.value.sites.F1 },
    });
    expect(pushRule.status).toBe(403);
    const endpoint = await h.value.call('POST', `/integrations/${mine}/endpoints`, {
      token: tokens.employee!,
      body: { direction: 'outbound', url: 'https://example.com/hook' },
    });
    expect(endpoint.status).toBe(403);
  });
it('losing the factory stops the personal link; re-granting restores it', async () => {
    const id = await boundConnection(h.value.sites.F1, tokens.employee!);
    const before = await h.value.call('GET', '/integrations/usable', { token: tokens.employee! });
    expect(before.body.items.some((c: { id: string }) => c.id === id)).toBe(true);
    // The CFO takes BNF away from the employee (assigning factories is the
    // access right), then gives it back.
    const sites = (await h.value.pool.query('SELECT site_id FROM user_sites WHERE user_id = $1', [h.value.ids.employee])).rows.map((r) => r.site_id as string);
    const removed = await h.value.call('PUT', `/users/${h.value.ids.employee}/sites`, { token: tokens.cfo!, body: { siteIds: sites.filter((x) => x !== h.value.sites.F1) } });
    expect(removed.status, JSON.stringify(removed.body)).toBe(204);
    const during = await h.value.call('GET', '/integrations/usable', { token: tokens.employee! });
    expect(during.body.items.some((c: { id: string }) => c.id === id)).toBe(false);
    const restored = await h.value.call('PUT', `/users/${h.value.ids.employee}/sites`, { token: tokens.cfo!, body: { siteIds: sites } });
    expect(restored.status).toBe(202);
    expect((await h.value.call('POST', `/privilege-changes/${restored.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
    const after = await h.value.call('GET', '/integrations/usable', { token: tokens.employee! });
    expect(after.body.items.some((c: { id: string }) => c.id === id)).toBe(true);
  });
it('factories are data: an administrator creates one, assigns a person, who then links it', async () => {
    const denied = await h.value.call('POST', '/sites', {
      token: tokens.employee!,
      body: { code: 'NEW1', nameEn: 'New factory', nameAr: 'مصنع جديد' },
    });
    expect(denied.status).toBe(403);
    const made = await h.value.call('POST', '/sites', {
      token: tokens.cfo!,
      body: { code: `F${Math.random().toString(36).slice(2, 6).toUpperCase()}`, nameEn: 'New factory', nameAr: 'مصنع جديد' },
    });
    expect(made.status, JSON.stringify(made.body)).toBe(201);
    const newSiteId = made.body.id as string;
    // Before assignment the employee cannot link it; after, they can.
    const early = await h.value.call('POST', '/integrations', {
      token: tokens.employee!,
      body: { code: code(), nameEn: 'Navision bound', nameAr: 'نافيجن', enabled: true, siteId: newSiteId },
    });
    expect(early.status).toBeGreaterThanOrEqual(400);
    const sites = (await h.value.pool.query('SELECT site_id FROM user_sites WHERE user_id = $1', [h.value.ids.employee])).rows.map((r) => r.site_id as string);
    const assigned = await h.value.call('PUT', `/users/${h.value.ids.employee}/sites`, { token: tokens.cfo!, body: { siteIds: [...sites, newSiteId] } });
    expect(assigned.status).toBe(202);
    expect((await h.value.call('POST', `/privilege-changes/${assigned.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
    await boundConnection(newSiteId, tokens.employee!);
    const unassigned = await h.value.call('PUT', `/users/${h.value.ids.employee}/sites`, { token: tokens.cfo!, body: { siteIds: sites } });
    expect(unassigned.status).toBe(204);
  });
it('an administrator cannot share their own bound link either, and a deny stops linking', async () => {
    const id = await boundConnection(h.value.sites.F1);
    const share = await h.value.call('POST', `/integrations/${id}/shares`, {
      token: tokens.cfo!,
      body: { subjectKind: 'user', userId: h.value.ids.accountant },
    });
    expect(share.status, JSON.stringify(share.body)).toBeGreaterThanOrEqual(400);

    // integrations.ownAccount is everyone's by default and deny-able per person.
    const deny = await h.value.call('PUT', `/access/users/${h.value.ids.employee}/capabilities`, {
      token: tokens.cfo!,
      body: { overrides: [{ key: 'integrations.ownAccount', effect: 'deny' }] },
    });
    expect(deny.status, JSON.stringify(deny.body)).toBe(204);
    const refused = await h.value.call('POST', '/integrations', {
      token: tokens.employee!,
      body: { code: code(), nameEn: 'Navision bound', nameAr: 'نافيجن', enabled: true, siteId: h.value.sites.F1 },
    });
    expect(refused.status).toBe(403);
    const cleared = await h.value.call('PUT', `/access/users/${h.value.ids.employee}/capabilities`, {
      token: tokens.cfo!,
      body: { overrides: [] },
    });
    expect(cleared.status).toBe(202);
    expect((await h.value.call('POST', `/privilege-changes/${cleared.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
  });
});
