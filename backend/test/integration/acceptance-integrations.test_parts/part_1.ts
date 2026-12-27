import { describe, expect, it } from 'vitest';
import { h, tokens, navBase, seenAuth } from './part_0.js';

export async function makeSource(body: Record<string, unknown>): Promise<{ integrationId: string; sourceId: string }> {
  const integration = await h.value.call('POST', '/integrations', {
    token: tokens.cfo!,
    body: { code: `NAV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`, nameEn: 'Navision', nameAr: 'نافيجن', enabled: true },
  });
  const integrationId = integration.body.id as string;
  const made = await h.value.call('POST', `/integrations/${integrationId}/sources`, {
    token: tokens.cfo!,
    body: {
      kind: 'odata',
      name: 'Purchase invoices',
      serviceUrl: navBase.value,
      entitySet: "Company('CRONUS')/Purchase_Invoice",
      top: 100,
      keyField: 'No',
      headers: {},
      archiveTitleField: 'Description',
      archiveDateField: 'Posting_Date',
      archiveTypeField: 'Document_Type',
      ...body,
    },
  });
  expect(made.status, JSON.stringify(made.body)).toBe(201);
  return { integrationId, sourceId: made.body.id as string };
}

describe('item 7: Navision auth modes against a mock NAV', () => {
  it('NavUserPassword: Basic with username and access key; test says ok', async () => {
    const { integrationId, sourceId } = await makeSource({ authMode: 'basic', authUsername: 'nav.user', secret: 'ACCESS-KEY-123' });
    const test = await h.value.call('POST', `/integrations/${integrationId}/sources/${sourceId}/test`, { token: tokens.cfo! });
    expect(test.status).toBe(200);
    expect(test.body).toMatchObject({ ok: true, diagnosis: 'ok' });
    const listed = await h.value.call('GET', `/integrations/${integrationId}/sources`, { token: tokens.cfo! });
    expect(listed.body.items[0]).toMatchObject({ authMode: 'basic', authUsername: 'nav.user', hasSecret: true });
    expect(JSON.stringify(listed.body)).not.toContain('ACCESS-KEY-123');
  });

  it('Windows: NTLM negotiate and authenticate, proof verified by the server', async () => {
    const { integrationId, sourceId } = await makeSource({
      authMode: 'ntlm', authUsername: 'nav.windows', authDomain: 'FACTORY', secret: 'windows-password',
    });
    const test = await h.value.call('POST', `/integrations/${integrationId}/sources/${sourceId}/test`, { token: tokens.cfo! });
    expect(test.body).toMatchObject({ ok: true, diagnosis: 'ok' });
    expect(seenAuth.filter((x) => x === 'NTLM').length).toBeGreaterThanOrEqual(2);
  });

  it('Bearer still works, and a wrong key is diagnosed as auth, a missing set as not_found', async () => {
    const good = await makeSource({ authMode: 'bearer', secret: 'good-token' });
    const okTest = await h.value.call('POST', `/integrations/${good.integrationId}/sources/${good.sourceId}/test`, { token: tokens.cfo! });
    expect(okTest.body).toMatchObject({ ok: true, diagnosis: 'ok' });

    const wrong = await makeSource({ authMode: 'basic', authUsername: 'nav.user', secret: 'WRONG-KEY' });
    const authTest = await h.value.call('POST', `/integrations/${wrong.integrationId}/sources/${wrong.sourceId}/test`, { token: tokens.cfo! });
    expect(authTest.body).toMatchObject({ ok: false, diagnosis: 'auth', status: 401 });

    const missing = await makeSource({ authMode: 'bearer', secret: 'good-token', entitySet: 'Missing_Set' });
    const missingTest = await h.value.call('POST', `/integrations/${missing.integrationId}/sources/${missing.sourceId}/test`, { token: tokens.cfo! });
    expect(missingTest.body).toMatchObject({ ok: false, diagnosis: 'not_found', status: 404 });
  });

  it('basic without a username, and a password to a public http address, are refused at save', async () => {
    const integration = await h.value.call('POST', '/integrations', {
      token: tokens.cfo!,
      body: { code: `NAV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`, nameEn: 'Navision', nameAr: 'نافيجن', enabled: true },
    });
    const id = integration.body.id as string;
    const noUser = await h.value.call('POST', `/integrations/${id}/sources`, {
      token: tokens.cfo!,
      body: { kind: 'odata', name: 'x', serviceUrl: navBase.value, entitySet: 'Purchase_Invoice', headers: {}, authMode: 'basic', secret: 'k' },
    });
    expect(noUser.status).toBeGreaterThanOrEqual(400);
    const publicHttp = await h.value.call('POST', `/integrations/${id}/sources`, {
      token: tokens.cfo!,
      body: {
        kind: 'odata', name: 'x', serviceUrl: 'http://nav.example.com/DynamicsNAV/OData', entitySet: 'Purchase_Invoice',
        headers: {}, authMode: 'basic', authUsername: 'nav.user', secret: 'k',
      },
    });
    expect(publicHttp.status).toBeGreaterThanOrEqual(400);
  });
});

describe('item 9: the Navision archive reads through the reader connection', () => {
  it('shows what the NAV account may see, filtered by type, date and text', async () => {
    const { integrationId, sourceId } = await makeSource({ authMode: 'basic', authUsername: 'nav.user', secret: 'ACCESS-KEY-123' });
    const all = await h.value.call('GET', `/archive/navision/${integrationId}/${sourceId}/papers`, { token: tokens.cfo! });
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(3);
    expect(all.body.items[0]).toMatchObject({ key: 'PI-100', title: 'Cartons from supplier A', date: '2026-11-02', type: 'Invoice' });
    expect(all.body.mine).toBe(true);

    const byType = await h.value.call('GET', `/archive/navision/${integrationId}/${sourceId}/papers?type=${encodeURIComponent('Credit Memo')}`, { token: tokens.cfo! });
    expect(byType.body.total).toBe(1);
    const byDate = await h.value.call('GET', `/archive/navision/${integrationId}/${sourceId}/papers?from=2026-01-01&to=2026-12-31`, { token: tokens.cfo! });
    expect(byDate.body.total).toBe(2);
    const byText = await h.value.call('GET', `/archive/navision/${integrationId}/${sourceId}/papers?q=film`, { token: tokens.cfo! });
    expect(byText.body.total).toBe(1);
  });

  it('a different NAV account sees a different archive; sharing opens it, unshared does not', async () => {
    const windows = await makeSource({ authMode: 'ntlm', authUsername: 'nav.windows', authDomain: 'FACTORY', secret: 'windows-password' });
    const mine = await h.value.call('GET', `/archive/navision/${windows.integrationId}/${windows.sourceId}/papers`, { token: tokens.cfo! });
    expect(mine.body.total).toBe(1);

    const unshared = await h.value.call('GET', `/archive/navision/${windows.integrationId}/${windows.sourceId}/papers`, { token: tokens.accountant! });
    expect(unshared.status).toBe(404);
    const sourcesBefore = await h.value.call('GET', '/archive/navision/sources', { token: tokens.accountant! });
    expect(sourcesBefore.body.items.some((x: { sourceId: string }) => x.sourceId === windows.sourceId)).toBe(false);

    const share = await h.value.call('POST', `/integrations/${windows.integrationId}/shares`, {
      token: tokens.cfo!,
      body: { subjectKind: 'user', userId: h.value.ids.accountant },
    });
    expect([200, 201]).toContain(share.status);
    const shared = await h.value.call('GET', `/archive/navision/${windows.integrationId}/${windows.sourceId}/papers`, { token: tokens.accountant! });
    expect(shared.status).toBe(200);
    expect(shared.body.total).toBe(1);
    expect(shared.body.mine).toBe(false);
    expect(shared.body.ownerName).toBeTruthy();

    const employee = await h.value.call('GET', `/archive/navision/${windows.integrationId}/${windows.sourceId}/papers`, { token: tokens.employee! });
    expect(employee.status).toBe(403);

    const audit = await h.value.pool.query(
      `SELECT count(*)::int AS n FROM audit_log WHERE action = 'browse_nav_archive' AND entity_id = $1`,
      [windows.integrationId],
    );
    expect(audit.rows[0].n).toBeGreaterThanOrEqual(2);
  });
});
