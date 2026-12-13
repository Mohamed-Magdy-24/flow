import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};
const CHAIN = ['deptmanager', 'factorymanager', 'accountsadmin', 'accountant', 'supervisor', 'accountsmanager', 'treasury', 'cfo', 'gm'];

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'treasuryofficer', ...CHAIN]) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const act = async (id: string, as: string, action: string, body: Record<string, unknown> = {}) => {
  const d = await h.call('GET', `/documents/${id}`, { token: tokens[as]! });
  const version = (d.body as { version: number }).version;
  return h.call('POST', `/documents/${id}/${action}`, { token: tokens[as]!, body: { version, ...body } });
};

async function approvedCdv(): Promise<{ id: string; version: number }> {
  const r = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Pay flow test', amount: '4200', currency: 'EGP', payload: { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts payment' } },
  });
  expect(r.status).toBe(201);
  const { id } = r.body as { id: string };
  expect((await act(id, 'employee', 'submit')).status).toBe(204);
  for (const as of CHAIN) expect((await act(id, as, 'approve')).status).toBe(204);
  const d = await h.call('GET', `/documents/${id}`, { token: tokens.cfo! });
  const body = d.body as { status: string; version: number };
  expect(body.status).toBe('APPROVED');
  return { id, version: body.version };
}

interface AdminTypeItem {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  creatorRoles: string[];
  enabled: boolean;
  minAttachments: number;
  requiresSignature: boolean;
  terminalState: string;
  formSchema: { amountRequired: boolean; fields: unknown[] };
  steps: { roleCode: string; resolver: string; actionKind: string; returnTo: string; requiresSignature: boolean }[];
}

/** The CFO turns the per-type "the approver may also pay" switch on or off. */
async function setSelfPayment(allow: boolean): Promise<void> {
  const list = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
  const items = (list.body as { items: AdminTypeItem[] }).items;
  const cdv = items.find((x) => x.code === 'CDV')!;
  const r = await h.call('PUT', `/admin/document-types/${cdv.id}`, {
    token: tokens.cfo!,
    body: {
      nameEn: cdv.nameEn, nameAr: cdv.nameAr, creatorRoles: cdv.creatorRoles,
      amountRequired: cdv.formSchema.amountRequired, minAttachments: cdv.minAttachments,
      enabled: cdv.enabled, requiresSignature: cdv.requiresSignature, allowSelfPayment: allow,
      fields: cdv.formSchema.fields, terminalState: cdv.terminalState,
      steps: cdv.steps.map((s) => ({ roleCode: s.roleCode, resolver: s.resolver, actionKind: s.actionKind, returnTo: s.returnTo, requiresSignature: s.requiresSignature })),
      statuses: [],
    },
  });
  expect(r.status).toBe(200);
}

describe('treasury payment', () => {
  it('marks an approved CDV as paid with a reference, records it, and notifies the creator', async () => {
    const { id, version } = await approvedCdv();
    const r = await h.call('POST', `/documents/${id}/pay`, { token: tokens.treasuryofficer!, body: { version, reference: 'TRX-2026-991', note: 'Paid by bank transfer' } });
    expect(r.status).toBe(204);

    const after = await h.call('GET', `/documents/${id}`, { token: tokens.cfo! });
    const body = after.body as { status: string; payment: { reference: string; note: string; paidByName: string } | null; actions: { pay: boolean }; handover: { kind: string }[] };
    expect(body.status).toBe('PAID');
    expect(body.payment?.reference).toBe('TRX-2026-991');
    expect(body.payment?.note).toBe('Paid by bank transfer');
    expect(body.actions.pay).toBe(false);
    expect(body.handover.some((x) => x.kind === 'pay')).toBe(true);

    const notes = await h.call('GET', '/notifications?page=1&page_size=5', { token: tokens.employee! });
    const events = (notes.body as { items: { event: string }[] }).items.map((n) => n.event);
    expect(events).toContain('paid');
  });

  it('rejects pay from a non-treasury role, a missing reference, a non-approved document, and double payment', async () => {
    const { id, version } = await approvedCdv();
    expect((await h.call('POST', `/documents/${id}/pay`, { token: tokens.employee!, body: { version, reference: 'XX-1' } })).status).toBe(403);
    expect((await h.call('POST', `/documents/${id}/pay`, { token: tokens.treasuryofficer!, body: { version, reference: 'x' } })).status).toBe(422);

    // non-approved document cannot be paid
    const draft = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PCV', siteId: h.sites.F1, summary: 'Pay state guard', amount: '300', currency: 'EGP', payload: { payee: 'Corner Shop', purpose: 'Cleaning supplies' } },
    });
    const { id: draftId } = draft.body as { id: string };
    const dv = (draft.body as { version: number }).version;
    expect((await h.call('POST', `/documents/${draftId}/pay`, { token: tokens.treasuryofficer!, body: { version: dv, reference: 'TRX-2' } })).status).toBe(409);

    expect((await h.call('POST', `/documents/${id}/pay`, { token: tokens.treasuryofficer!, body: { version, reference: 'TRX-2026-991' } })).status).toBe(204);
    const again = await h.call('POST', `/documents/${id}/pay`, { token: tokens.treasuryofficer!, body: { version: version + 1, reference: 'TRX-DOUBLE' } });
    expect(again.status).toBe(409);
  });

  it('lets the treasury manager and the CFO record payment, and refuses roles without the capability', async () => {
    // FEATURES 39: the treasury manager or the CFO may mark an approved voucher paid.
    // Both of them approved a stage of this document, so the type has to allow it (see the next test).
    await setSelfPayment(true);
    const byManager = await approvedCdv();
    expect((await h.call('POST', `/documents/${byManager.id}/pay`, { token: tokens.treasury!, body: { version: byManager.version, reference: 'TRX-TM-1' } })).status).toBe(204);
    expect(((await h.call('GET', `/documents/${byManager.id}`, { token: tokens.treasury! })).body as { status: string }).status).toBe('PAID');

    const byCfo = await approvedCdv();
    expect((await h.call('POST', `/documents/${byCfo.id}/pay`, { token: tokens.cfo!, body: { version: byCfo.version, reference: 'TRX-CFO-1' } })).status).toBe(204);

    const refused = await approvedCdv();
    expect((await h.call('POST', `/documents/${refused.id}/pay`, { token: tokens.accountant!, body: { version: refused.version, reference: 'TRX-AC-1' } })).status).toBe(403);
    const acct = await h.call('GET', `/documents/${refused.id}`, { token: tokens.accountant! });
    expect((acct.body as { actions: { pay: boolean } }).actions.pay).toBe(false);
    const officer = await h.call('GET', `/documents/${refused.id}`, { token: tokens.treasuryofficer! });
    expect((officer.body as { actions: { pay: boolean } }).actions.pay).toBe(true);
    await setSelfPayment(false);
  });

  it('refuses payment from someone who approved a stage unless the type allows it', async () => {
    // Default off: an approver cannot also record the payment of the same document.
    await setSelfPayment(false);
    const blocked = await approvedCdv();
    const refused = await h.call('POST', `/documents/${blocked.id}/pay`, { token: tokens.treasury!, body: { version: blocked.version, reference: 'TRX-SELF-1' } });
    expect(refused.status).toBe(403);
    expect((refused.body as { error: { code: string } }).error.code).toBe('forbidden');
    const same = await h.call('GET', `/documents/${blocked.id}`, { token: tokens.treasury! });
    expect((same.body as { status: string }).status).toBe('APPROVED');
    // The UI must not offer a payment the rule refuses.
    expect((same.body as { actions: { pay: boolean } }).actions.pay).toBe(false);
    // Someone who did not approve a stage still can.
    expect((await h.call('POST', `/documents/${blocked.id}/pay`, { token: tokens.treasuryofficer!, body: { version: blocked.version, reference: 'TRX-SELF-2' } })).status).toBe(204);

    // With the switch on for this type, the approver may pay.
    await setSelfPayment(true);
    const allowed = await approvedCdv();
    expect((await h.call('POST', `/documents/${allowed.id}/pay`, { token: tokens.treasury!, body: { version: allowed.version, reference: 'TRX-SELF-3' } })).status).toBe(204);
    await setSelfPayment(false);
  });
});
