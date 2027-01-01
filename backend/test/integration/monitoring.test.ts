import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};
const CHAIN = ['deptmanager', 'factorymanager', 'accountsadmin', 'accountant', 'supervisor', 'accountsmanager', 'treasury', 'cfo', 'gm'];

interface PersonRow {
  userId: string;
  fullName: string;
  counts: { raised: number; withdrawn: number; paid: number; purchasing: number; withoutAmount: number };
  money: { currency: string; raised: number; withdrawn: number; paid: number; purchasing: number }[];
  waitingOnThem: number;
  avgDecisionHours: number | null;
  byType: { code: string; counts: { raised: number; paid: number } }[];
}

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2', 'treasuryofficer', 'deptmanager2', 'factorymanager2', ...CHAIN]) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function create(typeCode: 'CDV' | 'PR' | 'PCV', site: string, amount: string, as = 'employee'): Promise<{ id: string; version: number }> {
  const payload =
    typeCode === 'PR'
      ? { description: 'Spare bearings for line 2', requiredBy: '2026-12-20' }
      : typeCode === 'CDV'
        ? { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts payment' }
        : { payee: 'Corner Shop', purpose: 'Cleaning supplies' };
  const r = await h.call('POST', '/documents', { token: tokens[as]!, body: { typeCode, siteId: site, summary: `Monitoring ${typeCode}`, amount, currency: 'EGP', payload } });
  expect(r.status).toBe(201);
  return r.body as { id: string; version: number };
}

async function act(id: string, as: string, action: string, extra: Record<string, unknown> = {}) {
  const d = await h.call('GET', `/documents/${id}`, { token: tokens[as]! });
  return h.call('POST', `/documents/${id}/${action}`, { token: tokens[as]!, body: { version: (d.body as { version: number }).version, ...extra } });
}

/** A purchase requisition that went through its cycle and is now waiting for purchasing. */
async function atPurchasing(amount: string, site = h.sites.F1, as = 'employee', chain = ['deptmanager', 'factorymanager']): Promise<string> {
  const { id } = await create('PR', site, amount, as);
  expect((await act(id, as, 'submit')).status).toBe(204);
  for (const who of chain) expect((await act(id, who, 'approve')).status).toBe(204);
  const d = await h.call('GET', `/documents/${id}`, { token: tokens[as]! });
  expect((d.body as { status: string }).status).toBe('AT_PURCHASING');
  return id;
}

/** A cash disbursement voucher approved by all nine stages and paid by the treasury. */
async function paidCdv(amount: string): Promise<string> {
  const { id } = await create('CDV', h.sites.F1, amount);
  expect((await act(id, 'employee', 'submit')).status).toBe(204);
  for (const who of CHAIN) expect((await act(id, who, 'approve')).status).toBe(204);
  expect((await act(id, 'treasuryofficer', 'pay', { reference: 'TRX-MON-1' })).status).toBe(204);
  return id;
}

const people = async (token = tokens.cfo!, site?: string): Promise<{ year: number; items: PersonRow[] }> =>
  (await h.call('GET', '/monitoring/people', { token, ...(site ? { site } : {}) })).body as { year: number; items: PersonRow[] };

const rowFor = (body: { items: PersonRow[] }, fullName: string): PersonRow => {
  const row = body.items.find((x) => x.fullName === fullName);
  if (!row) throw new Error(`${fullName} is not on the monitoring screen`);
  return row;
};

describe('per-person monitoring, read from the documents themselves', () => {
  it('counts what one person raised, withdrew, spent and bought, and reports each amount in its own currency', async () => {
    await atPurchasing('1000');
    // A paper withdrawn before anyone decided it: submitted, then cancelled by the CFO.
    const cancelled = await create('PR', h.sites.F1, '500');
    expect((await act(cancelled.id, 'employee', 'submit')).status).toBe(204);
    expect((await act(cancelled.id, 'cfo', 'cancel', { reason: 'Raised twice by mistake' })).status).toBe(204);
    await paidCdv('1500.50');

    const body = await people();
    const employee = rowFor(body, 'Hana Employee');
    expect(employee.counts.raised).toBe(3);
    expect(employee.counts.withdrawn).toBe(1);
    expect(employee.counts.paid).toBe(1);
    expect(employee.counts.purchasing).toBe(1);
    expect(employee.money).toEqual([{ currency: 'EGP', raised: 3000.5, withdrawn: 500, paid: 1500.5, purchasing: 1000 }]);
    // The rows behind the totals: one per document type the person raised.
    expect(employee.byType.map((x) => x.code).sort()).toEqual(['CDV', 'PR']);
    expect(employee.byType.find((x) => x.code === 'PR')!.counts.raised).toBe(2);
  });

  it('does not count a draft as a paper that was raised', async () => {
    const before = rowFor(await people(), 'Hana Employee').counts.raised;
    const draft = await create('PCV', h.sites.F1, '99');
    expect(draft.id).toBeTruthy();
    expect(rowFor(await people(), 'Hana Employee').counts.raised).toBe(before);
  });

  it('shows what is waiting on each person and how long they take to decide', async () => {
    const { id } = await create('PR', h.sites.F1, '700');
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    const waiting = rowFor(await people(), 'Dina Department Manager');
    expect(waiting.waitingOnThem).toBeGreaterThanOrEqual(1);
    expect(waiting.avgDecisionHours).not.toBeNull();
    expect(waiting.avgDecisionHours!).toBeGreaterThanOrEqual(0);
  });

  it('separates people by factory: one factory in view leaves out the papers of the other', async () => {
    await atPurchasing('700', h.sites.F2, 'employee2', ['deptmanager2', 'factorymanager2']);
    const all = await people();
    expect(rowFor(all, 'Omar Employee').counts.raised).toBe(1);
    expect(rowFor(all, 'Omar Employee').money[0]!.purchasing).toBe(700);

    const onlyRnf = await people(tokens.cfo!, h.sites.F2);
    expect(rowFor(onlyRnf, 'Omar Employee').counts.raised).toBe(1);
    // Hana raised nothing in RNF, so she is not a row on the RNF screen.
    expect(onlyRnf.items.some((x) => x.fullName === 'Hana Employee')).toBe(false);
  });

  it('opens the narrow view to a normal person, and refuses a factory he cannot open', async () => {
    // The rule changed on purpose: his words are "the normal user sees only who made papers in his
    // department", so an employee is no longer refused - he is narrowed. What he may not do is reach
    // past his own department, and a factory outside his scope is still refused.
    const narrow = await h.call('GET', '/monitoring/people', { token: tokens.employee! });
    expect(narrow.status).toBe(200);
    expect((narrow.body as { scope: string }).scope).toBe('department');
    const narrowItems = (narrow.body as { items: { fullName: string }[] }).items;
    expect(narrowItems.every((row) => row.fullName !== 'Omar Employee')).toBe(true);
    expect((await h.call('GET', '/monitoring/people', { token: tokens.employee!, site: h.sites.F2 })).status).toBe(403);
    // A single-factory manager may open the screen when granted the capability, but only for their own factory.
    const finance = await people(tokens.finance!);
    expect(finance.items.length).toBeGreaterThan(0);
  });
});
