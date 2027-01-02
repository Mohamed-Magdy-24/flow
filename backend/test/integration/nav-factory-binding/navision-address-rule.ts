import { describe, expect, it } from 'vitest';
import { boundConnection, h, tokens, navBase, code, setCompanyAddress } from './setup.js';

const personal = (serviceUrl: string, extra: {[key: string]: unknown} = {}) => ({
  kind: 'odata',
  name: 'Invoices',
  serviceUrl,
  entitySet: "Company('BNF')/Purchase_Invoice",
  top: 10,
  keyField: 'No',
  headers: {},
  ...extra,
});

describe('the Navision server address belongs to the company, the credentials to the person', () => {
  it('a normal user cannot set or change the server address', async () => {
    await setCompanyAddress();
    const mine = await boundConnection(h.value.sites.F1, tokens.employee!);
    // A second, unapproved address: the employee may not point their own link at it.
    const refused = await h.value.call('POST', `/integrations/${mine}/sources`, {
      token: tokens.employee!,
      body: personal('http://127.0.0.1:9/OData', { authMode: 'basic', authUsername: 'employee.nav', secret: 'own-key' }),
    });
    expect(refused.status, JSON.stringify(refused.body)).toBe(422);
    expect(refused.body.error.fields.serviceUrl).toBe('address_is_administrators');
    // And nothing was saved: the link still lists no sources.
    const listed = await h.value.call('GET', `/integrations/${mine}/sources`, { token: tokens.employee! });
    expect(listed.body.items).toEqual([]);
  });

  it('an administrator sets the address, and a personal link then uses it', async () => {
    const approved = await setCompanyAddress();
    const mine = await boundConnection(h.value.sites.F1, tokens.employee!);
    const saved = await h.value.call('POST', `/integrations/${mine}/sources`, {
      token: tokens.employee!,
      body: personal(approved, { authMode: 'basic', authUsername: 'employee.nav', secret: 'own-key' }),
    });
    expect(saved.status, JSON.stringify(saved.body)).toBe(201);
    // The address was already cleared for the company, so no new approval is asked for.
    expect(saved.body.destination.status).toBe('approved');
    // The connection test beside the address answers for the person's own account.
    const tested = await h.value.call('POST', `/integrations/${mine}/sources/${saved.body.id}/test`, { token: tokens.employee! });
    expect(tested.status, JSON.stringify(tested.body)).toBe(200);
    expect(tested.body.diagnosis).toBe('ok');
  });

  it('a personal link with no username and password is refused by name', async () => {
    const approved = await setCompanyAddress();
    const mine = await boundConnection(h.value.sites.F1, tokens.employee!);
    for (const body of [
      personal(approved),
      personal(approved, { authMode: 'none', authUsername: 'employee.nav' }),
    ]) {
      const refused = await h.value.call('POST', `/integrations/${mine}/sources`, { token: tokens.employee!, body });
      expect(refused.status, JSON.stringify(body)).toBe(422);
      expect(refused.body.error.fields?.authMode, JSON.stringify(refused.body)).toBe('credentials_required');
    }
    // The same address on a company connection needs no personal credentials: it is the
    // administrator's own connection, and its test is the company's.
    const company = await h.value.call('POST', '/integrations', {
      token: tokens.cfo!,
      body: { code: code(), nameEn: 'Navision server', nameAr: 'خادم نافيجن', enabled: true },
    });
    expect(company.status, JSON.stringify(company.body)).toBe(201);
    const adminSource = await h.value.call('POST', `/integrations/${company.body.id}/sources`, {
      token: tokens.cfo!,
      body: personal(approved),
    });
    expect(adminSource.status, JSON.stringify(adminSource.body)).toBe(201);
  });

  it('no read returns the person\u2019s password, not even to an administrator', async () => {
    const approved = await setCompanyAddress();
    const mine = await boundConnection(h.value.sites.F1, tokens.employee!);
    const saved = await h.value.call('POST', `/integrations/${mine}/sources`, {
      token: tokens.employee!,
      body: personal(approved, { authMode: 'basic', authUsername: 'employee.nav', secret: 'PERSONAL-NAV-PASSWORD' }),
    });
    expect(saved.status, JSON.stringify(saved.body)).toBe(201);
    const mineList = await h.value.call('GET', `/integrations/${mine}/sources`, { token: tokens.employee! });
    expect(mineList.body.items[0]).toMatchObject({ authMode: 'basic', authUsername: 'employee.nav', hasSecret: true });
    expect(JSON.stringify(mineList.body)).not.toContain('PERSONAL-NAV-PASSWORD');
    // A personal link is not readable by anybody else, the CFO included.
    const theirs = await h.value.call('GET', `/integrations/${mine}/sources`, { token: tokens.cfo! });
    expect(theirs.status).toBe(404);
    expect(JSON.stringify(theirs.body)).not.toContain('PERSONAL-NAV-PASSWORD');
    const url = navBase.value;
    expect(url).toBe(approved);
  });
});
