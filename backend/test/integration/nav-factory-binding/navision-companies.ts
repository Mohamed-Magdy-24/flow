import { describe, expect, it } from 'vitest';
import { boundConnection, companyAddress, h, tokens, setCompanyAddress } from './setup.js';

/** A person's own link to the company address, signed in with their own Navision account. */
async function personalLink(userToken: string, navUser: string): Promise<{ integrationId: string; sourceId: string }> {
  const approved = await setCompanyAddress();
  const integrationId = await boundConnection(h.value.sites.F1, userToken);
  const source = await h.value.call('POST', `/integrations/${integrationId}/sources`, {
    token: userToken,
    body: { kind: 'odata', name: 'Invoices', serviceUrl: approved, entitySet: "Company('BNF')/Purchase_Invoice", top: 10, keyField: 'No', headers: {}, authMode: 'basic', authUsername: navUser, secret: 'own-key' },
  });
  expect(source.status, JSON.stringify(source.body)).toBe(201);
  return { integrationId, sourceId: source.body.id as string };
}

async function discovered(): Promise<(name: string) => string> {
  const all = await h.value.call('GET', '/navision/companies/all', { token: tokens.cfo! });
  expect(all.status, JSON.stringify(all.body)).toBe(200);
  const byName = new Map((all.body.items as { id: string; name: string }[]).map((c) => [c.name, c.id]));
  return (name: string): string => {
    const id = byName.get(name);
    expect(id, `the server exposes ${name}`).toBeTruthy();
    return id as string;
  };
}

const assign = (userId: string | undefined, companyId: string, assigned: boolean) =>
  h.value.call('PUT', `/navision/companies/${companyId}/assignment`, { token: tokens.cfo!, body: { userId: userId as string, assigned } });

describe('one server address, several Navision companies, and Navision decides who opens which', () => {
  it('discovery lists every company the server exposes', async () => {
    await setCompanyAddress();
    const found = await h.value.call('POST', `/navision/companies/${companyAddress.integrationId}/${companyAddress.sourceId}/discover`, { token: tokens.cfo! });
    expect(found.status, JSON.stringify(found.body)).toBe(200);
    expect(found.body.ok).toBe(true);
    expect(found.body.items.map((c: { name: string }) => c.name)).toEqual(['BNF', 'HNF', 'RNF']);
    // A person who is not an integration administrator does not discover on the company connection.
    const refused = await h.value.call('POST', `/navision/companies/${companyAddress.integrationId}/${companyAddress.sourceId}/discover`, { token: tokens.employee! });
    expect(refused.status).toBe(403);
  });

  it('a user assigned a company their own Navision account cannot open does not see it', async () => {
    const mine = await personalLink(tokens.employee!, 'employee.nav');
    const signed = await h.value.call('POST', `/navision/companies/${mine.integrationId}/${mine.sourceId}/sign-in`, { token: tokens.employee! });
    expect(signed.status, JSON.stringify(signed.body)).toBe(200);
    expect(signed.body.items.map((c: { name: string }) => c.name)).toEqual(['BNF']);
    const idOf = await discovered();
    // The administrator assigns the factory's other company by mistake. Navision is the authority:
    // the assignment narrows and never widens, so the person still sees nothing they cannot open.
    expect((await assign(h.value.ids.employee, idOf('RNF'), true)).status).toBe(200);
    const after = await h.value.call('GET', '/navision/companies', { token: tokens.employee! });
    expect(after.body.items).toEqual([]);
    // Assigned one their account does open, they see exactly that one.
    expect((await assign(h.value.ids.employee, idOf('BNF'), true)).status).toBe(200);
    const narrowed = await h.value.call('GET', '/navision/companies', { token: tokens.employee! });
    expect(narrowed.body.items.map((c: { name: string }) => c.name)).toEqual(['BNF']);
  });

  it('a user with no assignment sees none', async () => {
    const mine = await personalLink(tokens.accountant!, 'accountant.nav');
    const signed = await h.value.call('POST', `/navision/companies/${mine.integrationId}/${mine.sourceId}/sign-in`, { token: tokens.accountant! });
    expect(signed.status, JSON.stringify(signed.body)).toBe(200);
    expect(signed.body.items.map((c: { name: string }) => c.name)).toEqual(['BNF', 'RNF']);
    // Their Navision account reaches two companies, and they are assigned none: nobody sees
    // everything by default.
    const mineList = await h.value.call('GET', '/navision/companies', { token: tokens.accountant! });
    expect(mineList.body.items).toEqual([]);
  });

  it('a user whose Navision account reaches two companies sees exactly those two', async () => {
    const mine = await personalLink(tokens.accountant!, 'accountant.nav');
    await h.value.call('POST', `/navision/companies/${mine.integrationId}/${mine.sourceId}/sign-in`, { token: tokens.accountant! });
    const idOf = await discovered();
    expect((await assign(h.value.ids.accountant, idOf('BNF'), true)).status).toBe(200);
    expect((await assign(h.value.ids.accountant, idOf('RNF'), true)).status).toBe(200);
    // Assigned a third company their account cannot open: it stays hidden.
    expect((await assign(h.value.ids.accountant, idOf('HNF'), true)).status).toBe(200);
    const mineList = await h.value.call('GET', '/navision/companies', { token: tokens.accountant! });
    expect(mineList.body.items.map((c: { name: string }) => c.name)).toEqual(['BNF', 'RNF']);
    // Only an integration administrator assigns, and only they see every company.
    const byPerson = await h.value.call('PUT', `/navision/companies/${idOf('BNF')}/assignment`, { token: tokens.employee!, body: { userId: h.value.ids.employee, assigned: true } });
    expect(byPerson.status).toBe(403);
    const every = await h.value.call('GET', '/navision/companies/all', { token: tokens.employee! });
    expect(every.status).toBe(403);
  });
});
