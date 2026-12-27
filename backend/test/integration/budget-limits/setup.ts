import { afterAll, beforeAll, expect } from 'vitest';
import { startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const tokens: Record<string, string> = {};

export const YEAR = new Date().getFullYear();

export interface Line {
  departmentId: string;
  departmentNameEn: string;
  docTypeId: string;
  typeCode: string;
  allocated: number;
  spent: number;
  consumed: number;
  remaining: number;
}

export interface Document {
  id: string;
  status: string;
  number: string | null;
  currentStep: number | null;
  version: number;
  amount: string | null;
  actions?: Record<string, unknown>;
}

beforeAll(async () => {
  h.value = await startHarness();
  for (const key of ['employee', 'employee2', 'deptmanager', 'deptmanager2', 'cfo', 'gm', 'treasuryofficer', 'accountsadmin']) {
    tokens[key] = await h.value.login(key);
  }
}, 180_000);

afterAll(async () => {
  await h.value?.stop();
});

export const lines = async (): Promise<Line[]> => {
  const r = await h.value.call('GET', `/budgets?year=${YEAR}`, { token: tokens.cfo! });
  expect(r.status).toBe(200);
  return (r.body as { items: Line[] }).items;
};

export const line = async (departmentId: string, typeCode: string): Promise<Line> => {
  const found = (await lines()).find((l) => l.departmentId === departmentId && l.typeCode === typeCode);
  if (!found) throw new Error(`no budget line for ${typeCode}`);
  return found;
};

export const held = (l: Line): number => Math.round((l.spent + l.consumed) * 100) / 100;

export const setBudget = (l: Line, allocated: number) =>
  h.value.call('PUT', '/budgets', { token: tokens.cfo!, body: { departmentId: l.departmentId, docTypeId: l.docTypeId, fiscalYear: YEAR, allocated, currency: 'EGP' } });

export const department = async (as: string): Promise<string> => {
  const me = await h.value.call('GET', '/me', { token: tokens[as]! });
  return (me.body as { departmentId: string }).departmentId;
};

export const create = (as: string, typeCode: string, siteId: string, amount: string, payload: Record<string, unknown>) =>
  h.value.call('POST', '/documents', { token: tokens[as]!, body: { typeCode, siteId, summary: `Budget limit ${amount}`, amount, currency: 'EGP', payload } });

export const doc = async (id: string, as = 'employee'): Promise<Document> => {
  const r = await h.value.call('GET', `/documents/${id}`, { token: tokens[as]! });
  expect(r.status).toBe(200);
  return r.body as Document;
};

export const act = async (id: string, as: string, action: string, body: Record<string, unknown> = {}) => {
  const d = await doc(id, as);
  return h.value.call('POST', `/documents/${id}/${action}`, { token: tokens[as]!, body: { version: d.version, ...body } });
};

export const CDV = { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts' };

export const PCV = { payee: 'Site petty cash', purpose: 'Cleaning materials' };
