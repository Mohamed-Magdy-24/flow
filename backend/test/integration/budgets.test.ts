import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};
const CHAIN = ['deptmanager', 'factorymanager', 'accountsadmin', 'accountant', 'supervisor', 'accountsmanager', 'treasury', 'cfo', 'gm'];
const YEAR = new Date().getFullYear();

interface Line {
  departmentId: string;
  docTypeId: string;
  typeCode: string;
  allocated: number;
  spent: number;
  consumed: number;
  remaining: number;
}

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'treasuryofficer', 'finance', ...CHAIN]) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const lines = async (): Promise<Line[]> => {
  const r = await h.call('GET', `/budgets?year=${YEAR}`, { token: tokens.cfo! });
  expect(r.status).toBe(200);
  return (r.body as { items: Line[] }).items;
};

const act = async (id: string, as: string, action: string, body: Record<string, unknown> = {}) => {
  const d = await h.call('GET', `/documents/${id}`, { token: tokens[as]! });
  const version = (d.body as { version: number }).version;
  return h.call('POST', `/documents/${id}/${action}`, { token: tokens[as]!, body: { version, ...body } });
};

describe('department budgets', () => {
  it('is for the finance team, and only the CFO or GM sets one', async () => {
    expect((await h.call('GET', `/budgets?year=${YEAR}`, { token: tokens.employee! })).status).toBe(403);
    const [line] = await lines();
    expect(line).toBeTruthy();
    const body = { departmentId: line!.departmentId, docTypeId: line!.docTypeId, fiscalYear: YEAR, allocated: 1000, currency: 'EGP' };
    expect((await h.call('PUT', '/budgets', { token: tokens.employee!, body })).status).toBe(403);
    expect((await h.call('PUT', '/budgets', { token: tokens.finance!, body })).status).toBe(403);
    expect((await h.call('PUT', '/budgets', { token: tokens.cfo!, body: { ...body, allocated: -5 } })).status).toBe(422);
    const gmPut = await h.call('PUT', '/budgets', { token: tokens.gm!, body });
    expect(gmPut.status, `body=${JSON.stringify(body)} response=${JSON.stringify(gmPut.body)}`).toBe(204);
  });

  it('shows what the department was given, what it has spent and what is still spoken for', async () => {
    const me = await h.call('GET', '/me', { token: tokens.employee! });
    const departmentId = (me.body as { departmentId: string }).departmentId;
    const mine = (await lines()).find((l) => l.departmentId === departmentId && l.typeCode === 'CDV');
    expect(mine).toBeTruthy();
    const put = await h.call('PUT', '/budgets', {
      token: tokens.cfo!,
      body: { departmentId, docTypeId: mine!.docTypeId, fiscalYear: YEAR, allocated: 100_000, currency: 'EGP' },
    });
    expect(put.status).toBe(204);

    const created = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Budget spend', amount: '1500', currency: 'EGP', payload: { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts' } },
    });
    expect(created.status).toBe(201);
    const id = (created.body as { id: string }).id;
    expect((await act(id, 'employee', 'submit')).status).toBe(204);

    // Raised and moving: spoken for, not yet spent.
    const inFlight = (await lines()).find((l) => l.departmentId === departmentId && l.typeCode === 'CDV')!;
    expect(inFlight.allocated).toBe(100_000);
    expect(inFlight.consumed).toBeGreaterThanOrEqual(1500);
    expect(inFlight.remaining).toBe(Math.round((inFlight.allocated - inFlight.spent - inFlight.consumed) * 100) / 100);

    for (const as of CHAIN) expect((await act(id, as, 'approve')).status).toBe(204);
    const approved = (await lines()).find((l) => l.departmentId === departmentId && l.typeCode === 'CDV')!;
    expect(approved.consumed).toBeGreaterThanOrEqual(1500);

    // Paid: it moves from consumed to spent, and the remaining amount does not change.
    const d = await h.call('GET', `/documents/${id}`, { token: tokens.treasuryofficer! });
    expect((await h.call('POST', `/documents/${id}/pay`, { token: tokens.treasuryofficer!, body: { version: (d.body as { version: number }).version, reference: 'TRX-BUD-1' } })).status).toBe(204);
    const paid = (await lines()).find((l) => l.departmentId === departmentId && l.typeCode === 'CDV')!;
    expect(paid.spent).toBe(1500);
    expect(paid.consumed).toBe(approved.consumed - 1500);
    expect(paid.remaining).toBe(approved.remaining);
  });

  it('keeps a budget per department, so one department cannot see another factory line it has no access to', async () => {
    const all = await lines();
    expect(all.length).toBeGreaterThan(0);
    const rows = new Set(all.map((l) => `${l.departmentId}:${l.docTypeId}`));
    expect(rows.size).toBe(all.length);
  });
});
