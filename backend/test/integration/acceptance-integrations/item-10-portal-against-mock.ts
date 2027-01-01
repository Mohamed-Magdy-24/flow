import { describe, expect, it } from 'vitest';
import { h, tokens, portalFaults } from './setup.js';

describe('item 10: the Portal against a mock ETA portal', () => {
  let connectionId = '';

  it('a refused sign-in stores nothing; a good one seals the password per person and company', async () => {
    const refused = await h.value.call('POST', '/portal/connections', {
      token: tokens.cfo!,
      body: { username: 'portal.user', password: 'wrong' },
    });
    expect(refused.status).toBeGreaterThanOrEqual(400);
    const empty = await h.value.call('GET', '/portal/connections', { token: tokens.cfo! });
    expect(empty.body.items).toHaveLength(0);

    const made = await h.value.call('POST', '/portal/connections', {
      token: tokens.cfo!,
      body: { username: 'portal.user', password: 'portal-password' },
    });
    expect(made.status, JSON.stringify(made.body)).toBe(201);
    expect(made.body).toMatchObject({ companyName: 'Factory Foods SAE', taxRegistrationNo: '123-456-789', username: 'portal.user' });
    expect(JSON.stringify(made.body)).not.toContain('portal-password');
    connectionId = made.body.id as string;

    const stored = await h.value.pool.query('SELECT secret_cipher FROM portal_connections WHERE id = $1', [connectionId]);
    expect(stored.rows[0].secret_cipher).not.toContain('portal-password');
  });

  it('lists the company papers with filters, and nobody else reads through it', async () => {
    const all = await h.value.call('GET', `/portal/connections/${connectionId}/papers`, { token: tokens.cfo! });
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(3);
    expect(all.body.companyName).toBe('Factory Foods SAE');
    const byType = await h.value.call('GET', `/portal/connections/${connectionId}/papers?type=c`, { token: tokens.cfo! });
    expect(byType.body.total).toBe(1);
    const byDate = await h.value.call('GET', `/portal/connections/${connectionId}/papers?from=2026-01-01&to=2026-12-31`, { token: tokens.cfo! });
    expect(byDate.body.total).toBe(2);
    const byText = await h.value.call('GET', `/portal/connections/${connectionId}/papers?q=${encodeURIComponent('Buyer Two')}`, { token: tokens.cfo! });
    expect(byText.body.total).toBe(1);

    const other = await h.value.call('GET', `/portal/connections/${connectionId}/papers`, { token: tokens.accountant! });
    expect(other.status).toBe(404);
    const otherList = await h.value.call('GET', '/portal/connections', { token: tokens.accountant! });
    expect(otherList.body.items).toHaveLength(0);
  });

  it('opens the PDF inline for printing and as a download, audit-logged', async () => {
    const inline = await h.value.call('GET', `/portal/connections/${connectionId}/papers/uuid-1/pdf`, { token: tokens.cfo!, raw: true });
    expect(inline.status).toBe(200);
    expect(String(inline.body)).toContain('%PDF-');
    expect(String(inline.headers?.['content-disposition'])).toContain('inline');
    const download = await h.value.call('GET', `/portal/connections/${connectionId}/papers/uuid-1/pdf?download=1`, { token: tokens.cfo!, raw: true });
    expect(String(download.headers?.['content-disposition'])).toContain('attachment');
    const missing = await h.value.call('GET', `/portal/connections/${connectionId}/papers/uuid-9/pdf`, { token: tokens.cfo! });
    expect(missing.status).toBe(404);

    const audit = await h.value.pool.query(
      `SELECT action FROM audit_log WHERE entity = 'portal_connection' AND entity_id = $1 ORDER BY at`,
      [connectionId],
    );
    const actions = audit.rows.map((r: { action: string }) => r.action);
    expect(actions).toContain('portal_connect');
    expect(actions).toContain('portal_list_papers');
    expect(actions).toContain('portal_open_pdf');
  });

  it('is connected only by an account that administers integrations, and the audit names it', async () => {
    const refused = await h.value.call('POST', '/portal/connections', {
      token: tokens.accountant!,
      body: { username: 'portal.user', password: 'portal-password' },
    });
    expect(refused.status, JSON.stringify(refused.body)).toBe(403);
    const rows = await h.value.pool.query<{ actor_id: string; at: Date }>(
      "SELECT actor_id, at FROM audit_log WHERE entity = 'portal_connection' AND action = 'portal_connect' ORDER BY at",
    );
    expect(rows.rows.length).toBeGreaterThan(0);
    expect(rows.rows.every((row) => row.actor_id === h.value.ids['cfo'])).toBe(true);
    expect(rows.rows[0]!.at).toBeInstanceOf(Date);
  });

  it('asks for a username and a password and nothing else', async () => {
    // His section 31: no location and no environment. A body that carries either is refused before any
    // sign-in is attempted, so nothing is sent and nothing is stored.
    const loginsBefore = portalFaults.logins;
    for (const extra of [{ environment: 'preproduction' }, { siteId: h.value.sites.F2 }]) {
      const refused = await h.value.call('POST', '/portal/connections', {
        token: tokens.employee!,
        body: { username: 'portal.user', password: 'portal-password', ...extra },
      });
      expect(refused.status, JSON.stringify(refused.body)).toBe(422);
    }
    expect(portalFaults.logins).toBe(loginsBefore);
    const list = await h.value.call('GET', '/portal/connections', { token: tokens.employee! });
    expect(list.body.items).toHaveLength(0);
  });

  it('reconnecting the same company updates the one connection instead of duplicating it', async () => {
    const again = await h.value.call('POST', '/portal/connections', {
      token: tokens.cfo!,
      body: { username: 'portal.user', password: 'portal-password' },
    });
    expect(again.status, JSON.stringify(again.body)).toBe(201);
    expect(again.body.id).toBe(connectionId);
    const list = await h.value.call('GET', '/portal/connections', { token: tokens.cfo! });
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].lastError).toBeNull();
    expect(list.body.items[0].lastCheckedAt).toBeTruthy();
  });

  it('a token that dies early is signed in again once, for the list and for the PDF', async () => {
    const loginsBefore = portalFaults.logins;
    portalFaults.documents401 = true;
    const papers = await h.value.call('GET', `/portal/connections/${connectionId}/papers`, { token: tokens.cfo! });
    expect(papers.status).toBe(200);
    expect(papers.body.total).toBe(3);
    expect(portalFaults.logins).toBe(loginsBefore + 1);

    portalFaults.pdf401 = true;
    const pdf = await h.value.call('GET', `/portal/connections/${connectionId}/papers/uuid-1/pdf`, { token: tokens.cfo!, raw: true });
    expect(pdf.status).toBe(200);
    expect(String(pdf.body)).toContain('%PDF-');
    expect(portalFaults.logins).toBe(loginsBefore + 2);
  });

  it('a portal failure that is not an expired sign-in is answered honestly, not retried into success', async () => {
    portalFaults.documents500 = true;
    const papers = await h.value.call('GET', `/portal/connections/${connectionId}/papers`, { token: tokens.cfo! });
    expect(papers.status).toBe(409);
    portalFaults.pdf500 = true;
    const pdf = await h.value.call('GET', `/portal/connections/${connectionId}/papers/uuid-1/pdf`, { token: tokens.cfo! });
    expect(pdf.status).toBe(409);
    // The connection itself survives a portal outage and reads again after it.
    const after = await h.value.call('GET', `/portal/connections/${connectionId}/papers`, { token: tokens.cfo! });
    expect(after.status).toBe(200);
    expect(after.body.total).toBe(3);
  });

  it('disconnect removes the sealed password', async () => {
    const gone = await h.value.call('DELETE', `/portal/connections/${connectionId}`, { token: tokens.cfo! });
    expect(gone.status).toBe(204);
    const list = await h.value.call('GET', '/portal/connections', { token: tokens.cfo! });
    expect(list.body.items).toHaveLength(0);
  });
});

describe('item 8: archive filter gaps', () => {
  it('date range, filed range, mine, has-files, sort and full-data search', async () => {
    const mk = (title: string, docDate: string, typeCode: string) =>
      h.value.call('POST', '/archive/items', {
        token: tokens.cfo!,
        body: { siteId: h.value.sites.F1, typeCode, title, docDate, referenceNo: `REF-${title}` },
      });
    const a = await mk('Alpha cartons', '2024-03-10', 'CDV');
    const b = await mk('Beta film', '2026-03-10', 'PCV');
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);

    const range = await h.value.call('GET', '/archive/items?date_from=2026-01-01&date_to=2026-12-31&type=PCV', { token: tokens.cfo! });
    expect(range.body.items.map((x: { title: string }) => x.title)).toEqual(['Beta film']);
    const yearRange = await h.value.call('GET', '/archive/items?date_from=2024-01-01&date_to=2024-12-31', { token: tokens.cfo! });
    expect(yearRange.body.items.some((x: { title: string }) => x.title === 'Alpha cartons')).toBe(true);
    const mine = await h.value.call('GET', '/archive/items?mine=1', { token: tokens.cfo! });
    expect(mine.body.total).toBeGreaterThanOrEqual(2);
    const notMine = await h.value.call('GET', `/archive/items?creator_id=${h.value.ids.accountant}`, { token: tokens.cfo! });
    expect(notMine.body.items.some((x: { title: string }) => x.title === 'Alpha cartons')).toBe(false);
    const noFiles = await h.value.call('GET', '/archive/items?has_files=0&q=Alpha', { token: tokens.cfo! });
    expect(noFiles.body.total).toBe(1);
    const withFiles = await h.value.call('GET', '/archive/items?has_files=1&q=Alpha', { token: tokens.cfo! });
    expect(withFiles.body.total).toBe(0);
    const byTypeText = await h.value.call('GET', '/archive/items?q=PCV', { token: tokens.cfo! });
    expect(byTypeText.body.items.some((x: { title: string }) => x.title === 'Beta film')).toBe(true);
    const sorted = await h.value.call('GET', '/archive/items?sort=title&q=cartons', { token: tokens.cfo! });
    expect(sorted.status).toBe(200);
    const badRange = await h.value.call('GET', '/archive/items?date_from=2026-12-31&date_to=2026-01-01', { token: tokens.cfo! });
    expect(badRange.status).toBeGreaterThanOrEqual(400);
  });
});
