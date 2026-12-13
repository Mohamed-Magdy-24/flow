import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

/**
 * "Send to admin" is an action an approver takes on purpose: the stage's own return target is the
 * writer, and the same paper can also be sent to the accounts admin who relays it.
 */
beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'accountsadmin', 'cfo']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function submitted() {
  const created = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: {
      typeCode: 'CDV',
      siteId: h.sites.F1,
      summary: 'Send to admin check',
      amount: '120.00',
      currency: 'EGP',
      payload: { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts' },
    },
  });
  expect(created.status).toBe(201);
  const id = created.body.id as string;
  const v = (await h.call('GET', `/documents/${id}`, { token: tokens.employee! })).body.version as number;
  expect((await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: v } })).status).toBe(204);
  return id;
}

const versionOf = async (id: string, who: string) => (await h.call('GET', `/documents/${id}`, { token: tokens[who]! })).body.version as number;

describe('a return that is sent to the accounts admin', () => {
  it('sends the paper to the admin queue even when the stage returns to the writer by default', async () => {
    const id = await submitted();
    const refused = await h.call('POST', `/documents/${id}/return`, { token: tokens.deptmanager!, body: { version: await versionOf(id, 'deptmanager'), comment: '' } });
    expect(refused.status).toBe(422);

    const sent = await h.call('POST', `/documents/${id}/return`, {
      token: tokens.deptmanager!,
      body: { version: await versionOf(id, 'deptmanager'), comment: 'The payee name is wrong on the paper.', to: 'accounts_admin' },
    });
    expect(sent.status).toBe(204);
    const after = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(after.body.status).toBe('RETURNED_TO_ADMIN');

    // The accounts admin is the one told about it, and they can relay it back to the writer.
    const notes = await h.pool.query(`SELECT user_id, event FROM notifications WHERE document_id = $1 ORDER BY created_at DESC`, [id]);
    expect(notes.rows.some((n) => n.event === 'return_to_relay')).toBe(true);
    const relayed = await h.call('POST', `/documents/${id}/relay`, { token: tokens.accountsadmin!, body: { version: await versionOf(id, 'accountsadmin') } });
    expect(relayed.status).toBe(204);
    const relayedDoc = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(relayedDoc.body.status).toBe('RETURNED');
  });

  it('returns to the writer when the approver chooses that instead', async () => {
    const id = await submitted();
    const sent = await h.call('POST', `/documents/${id}/return`, {
      token: tokens.deptmanager!,
      body: { version: await versionOf(id, 'deptmanager'), comment: 'Please attach the invoice.', to: 'creator' },
    });
    expect(sent.status).toBe(204);
    expect((await h.call('GET', `/documents/${id}`, { token: tokens.employee! })).body.status).toBe('RETURNED');
  });
});

describe('a document type created in the UI', () => {
  it('gets a cycle board with a card per stage, so the two canvases agree', async () => {
    const created = await h.call('POST', '/admin/document-types', {
      token: tokens.cfo!,
      body: {
        code: 'TST',
        nameEn: 'Test voucher',
        nameAr: 'سند اختبار',
        amountRequired: true,
        minAttachments: 0,
        enabled: true,
        creatorRoles: ['standard_user'],
        fields: [{ key: 'purpose', type: 'text', required: true, labelEn: 'Purpose', labelAr: 'الغرض' }],
        terminalState: 'APPROVED',
        steps: [
          { roleCode: 'dept_manager', resolver: 'creator_department_manager', actionKind: 'approve', returnTo: 'creator', requiresSignature: false },
          { roleCode: 'factory_manager', resolver: 'creator_factory_manager', actionKind: 'approve', returnTo: 'creator', requiresSignature: false },
        ],
        statuses: [],
      },
    });
    expect(created.status).toBe(201);
    const cycles = await h.call('GET', '/admin/cycles', { token: tokens.cfo! });
    const cycle = cycles.body.items.find((c: { code: string }) => c.code === 'TST_1');
    expect(cycle).toBeTruthy();
    expect(cycle.stepCount).toBe(2);
    const cards = (cycle.nodes as { kind: string }[]).filter((n) => n.kind === 'approval');
    expect(cards.length).toBe(2);
    expect((cycle.edges as unknown[]).length).toBeGreaterThanOrEqual(2);
  });
});

describe('an older cycle in the list', () => {
  it('reads in Arabic from the type it belongs to, even when no type points at it any more', async () => {
    const types = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
    const cdv = types.body.items.find((x: { code: string }) => x.code === 'CDV');
    await h.call('PATCH', `/admin/document-types/${cdv.id}`, {
      token: tokens.cfo!,
      body: { steps: [{ roleCode: 'dept_manager', resolver: 'creator_department_manager', actionKind: 'approve', returnTo: 'creator', requiresSignature: false }] },
    });
    const cycles = await h.call('GET', '/admin/cycles', { token: tokens.cfo! });
    const older = cycles.body.items.find((c: { code: string }) => c.code === 'CDV_1') ?? cycles.body.items.find((c: { nameEn: string }) => c.nameEn.includes('Cash'));
    expect(older).toBeTruthy();
    expect(older.nameAr).toBeTruthy();
    expect(older.nameAr).not.toBe(older.nameEn);
  });
});

describe('the form the requester fills', () => {
  it('carries the type code the requester is filling, so the paper can be matched to its form', async () => {
    const types = await h.call('GET', '/document-types', { token: tokens.employee! });
    const cdv = types.body.items.find((t: { code: string }) => t.code === 'CDV');
    expect(cdv.code).toBe('CDV');
  });
});
