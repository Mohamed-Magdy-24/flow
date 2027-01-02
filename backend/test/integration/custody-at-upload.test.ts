import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * His 17.7: when he uploads the paper he chooses whether it is custody or not, even for an
 * administrative paper or an advance that is not custody. 17.5 says what the two sides mean: some
 * papers are taken as custody on the person and other papers come from the department budget. So the
 * choice is made at upload, it is stored on the paper, and a custody paper is not a charge on the
 * department's line.
 */
let h: Harness;
const tokens: Record<string, string> = {};
const YEAR = new Date().getFullYear();

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'cfo']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

interface Line {
  departmentId: string;
  docTypeId: string;
  typeCode: string;
  consumed: number;
}

const cashLine = async (): Promise<Line> => {
  const me = await h.call('GET', '/me', { token: tokens.employee! });
  const departmentId = (me.body as { departmentId: string }).departmentId;
  const r = await h.call('GET', `/budgets?year=${YEAR}`, { token: tokens.cfo! });
  const line = (r.body as { items: Line[] }).items.find((l) => l.departmentId === departmentId && l.typeCode === 'CDV');
  expect(line, 'the cash line of the employee department').toBeTruthy();
  return line!;
};

/** A line with room in it, so a refusal could only come from the custody rule and not from the limit. */
const openLine = async (): Promise<Line> => {
  const line = await cashLine();
  const put = await h.call('PUT', '/budgets', {
    token: tokens.cfo!,
    body: { departmentId: line.departmentId, docTypeId: line.docTypeId, fiscalYear: YEAR, allocated: 100_000, currency: 'EGP' },
  });
  expect(put.status).toBe(204);
  return cashLine();
};

const cashPaper = (custody?: boolean) => ({
  typeCode: 'CDV',
  siteId: h.sites.F1,
  summary: custody ? 'Custody on the manager' : 'Charged to the department',
  amount: '2000',
  currency: 'EGP',
  payload: { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Site advance' },
  ...(custody === undefined ? {} : { custody }),
});

describe('custody is chosen when the paper is uploaded', () => {
  it('stores the choice on the paper and keeps a custody paper off the department line', async () => {
    const before = await openLine();
    const created = await h.call('POST', '/documents', { token: tokens.employee!, body: cashPaper(true) });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const doc = created.body as { id: string; version: number; custody: boolean };
    expect(doc.custody).toBe(true);
    const submitted = await h.call('POST', `/documents/${doc.id}/submit`, { token: tokens.employee!, body: { version: doc.version } });
    expect(submitted.status).toBe(204);
    // Money on the person, not on the line: the department's consumed figure does not move.
    expect((await cashLine()).consumed).toBe(before.consumed);
    const read = await h.call('GET', `/documents/${doc.id}`, { token: tokens.employee! });
    expect((read.body as { custody: boolean }).custody).toBe(true);
  });

  it('charges the line when the uploader does not choose custody, so the two sides are different', async () => {
    const before = await openLine();
    const created = await h.call('POST', '/documents', { token: tokens.employee!, body: cashPaper(false) });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const doc = created.body as { id: string; version: number; custody: boolean };
    expect(doc.custody).toBe(false);
    const submitted = await h.call('POST', `/documents/${doc.id}/submit`, { token: tokens.employee!, body: { version: doc.version } });
    expect(submitted.status).toBe(204);
    expect((await cashLine()).consumed).toBe(before.consumed + 2000);
  });

  it('refuses custody on a paper type that carries no amount, and says which part was refused', async () => {
    const refused = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PR', siteId: h.sites.F1, summary: 'A paper with no amount', payload: { description: 'Chairs', requiredBy: '2027-02-01' }, custody: true },
    });
    expect(refused.status).toBe(422);
    expect(JSON.stringify(refused.body)).toContain('no_amount');
  });
});
