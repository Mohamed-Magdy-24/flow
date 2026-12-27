import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'employee', 'deptmanager', 'factorymanager', 'accountsadmin']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const stepOf = (roleCode: string) => ({
  roleCode,
  resolver: roleCode === 'dept_manager' ? 'creator_department_manager' : roleCode === 'factory_manager' ? 'creator_factory_manager' : 'fixed_role',
  actionKind: 'approve',
});

const typeBody = (code: string) => ({
  nameEn: `${code} test type`,
  nameAr: `نوع ${code}`,
  creatorRoles: ['standard_user'],
  amountRequired: false,
  minAttachments: 0,
  enabled: true,
  terminalState: 'APPROVED',
  fields: [{ key: 'note', type: 'text', required: true, labelKey: 'custom.note', labelEn: 'Note', labelAr: 'ملاحظة' }],
  steps: [stepOf('dept_manager'), stepOf('factory_manager')],
});

async function createType(code: string): Promise<void> {
  const r = await h.call('POST', '/admin/document-types', { token: tokens.cfo!, body: { ...typeBody(code), code } });
  expect(r.status).toBe(201);
  const me = await h.call('GET', '/me', { token: tokens.employee! });
  const types = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
  const grant = await h.call('PUT', `/access/users/${me.body.id}`, {
    token: tokens.cfo!,
    body: { typeCodes: types.body.items.map((x: { code: string }) => x.code), siteIds: [h.sites.F1] },
  });
  if (grant.status === 202) {
    expect((await h.call('POST', `/privilege-changes/${grant.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
  } else {
    expect(grant.status).toBe(204);
  }
}

async function draft(code: string) {
  const r = await h.call('POST', '/documents', { token: tokens.employee!, body: { typeCode: code, siteId: h.sites.F1, summary: 'Movement check', payload: { note: 'x' } } });
  expect(r.status).toBe(201);
  return r.body as { id: string; version: number };
}

async function submitted(code: string): Promise<string> {
  const d = await draft(code);
  expect((await h.call('POST', `/documents/${d.id}/submit`, { token: tokens.employee!, body: { version: d.version } })).status).toBe(204);
  return d.id;
}

describe('serial numbers', () => {
  it('stays sequential and gapless per type and factory when several documents are submitted at once', async () => {
    await createType('SER');
    const drafts = [];
    for (let i = 0; i < 6; i++) drafts.push(await draft('SER'));
    const results = await Promise.all(drafts.map((d) => h.call('POST', `/documents/${d.id}/submit`, { token: tokens.employee!, body: { version: d.version } })));
    for (const r of results) expect(r.status).toBe(204);
    const year = new Date().getUTCFullYear();
    const rows = await h.pool.query(`SELECT d.number FROM documents d JOIN document_types t ON t.id = d.doc_type_id WHERE t.code = 'SER' ORDER BY d.number`);
    const numbers = rows.rows.map((r) => r.number as string);
    expect(numbers).toEqual([1, 2, 3, 4, 5, 6].map((n) => `SER-BNF-${year}-${String(n).padStart(5, '0')}`));
  });
});

describe('the paper original moving between factories', () => {
  it('is in transit until the other factory confirms receipt, then the paper is there', async () => {
    const id = await submitted('SER');
    expect((await h.call('GET', `/tracking/documents/${id}/movements`, { token: tokens.cfo! })).body.items).toEqual([]);

    const send = await h.call('POST', `/tracking/documents/${id}/movements`, { token: tokens.cfo!, body: { toSiteId: h.sites.F2, note: 'With the signed invoice' } });
    expect(send.status).toBe(201);
    const movementId = send.body.id as string;

    const inTransit = (await h.call('GET', `/tracking/documents/${id}/movements`, { token: tokens.cfo! })).body.items;
    expect(inTransit).toHaveLength(1);
    expect(inTransit[0]).toMatchObject({ fromSiteCode: 'BNF', toSiteCode: 'RNF', note: 'With the signed invoice', receivedAt: null, receivedByName: null });

    expect((await h.call('POST', `/tracking/documents/${id}/movements`, { token: tokens.cfo!, body: { toSiteId: h.sites.F2 } })).status).toBe(409);

    expect((await h.call('POST', `/tracking/documents/${id}/movements/${movementId}/receive`, { token: tokens.accountsadmin! })).status).toBe(204);
    const received = (await h.call('GET', `/tracking/documents/${id}/movements`, { token: tokens.cfo! })).body.items;
    expect(received[0].receivedAt).not.toBeNull();
    expect(received[0].receivedByName).toBe('Adel Accounts Admin');

    const paper = await h.call('GET', `/tracking/documents/${id}/paper`, { token: tokens.cfo! });
    expect(paper.body).toMatchObject({ holder: 'Adel Accounts Admin', location: 'RNF' });

    expect((await h.call('POST', `/tracking/documents/${id}/movements/${movementId}/receive`, { token: tokens.accountsadmin! })).status).toBe(409);
  });

  it('refuses a factory the paper is already at, and accounts without the paper capability', async () => {
    const id = await submitted('SER');
    expect((await h.call('POST', `/tracking/documents/${id}/movements`, { token: tokens.cfo!, body: { toSiteId: h.sites.F1 } })).status).toBe(422);
    expect((await h.call('GET', `/tracking/documents/${id}/movements`, { token: tokens.factorymanager! })).status).toBe(403);
    expect((await h.call('POST', `/tracking/documents/${id}/movements`, { token: tokens.factorymanager!, body: { toSiteId: h.sites.F2 } })).status).toBe(403);
    expect((await h.call('GET', `/tracking/documents/${id}/movements`, { token: tokens.employee! })).status).toBe(403);
  });

  it('records the send and the receipt in the audit log', async () => {
    const id = await submitted('SER');
    const send = await h.call('POST', `/tracking/documents/${id}/movements`, { token: tokens.cfo!, body: { toSiteId: h.sites.F2 } });
    await h.call('POST', `/tracking/documents/${id}/movements/${send.body.id}/receive`, { token: tokens.accountsadmin! });
    const rows = await h.pool.query(`SELECT action FROM audit_log WHERE entity_id = $1 AND action IN ('paper_sent','paper_received') ORDER BY seq`, [id]);
    expect(rows.rows.map((r) => r.action)).toEqual(['paper_sent', 'paper_received']);
  });
});
