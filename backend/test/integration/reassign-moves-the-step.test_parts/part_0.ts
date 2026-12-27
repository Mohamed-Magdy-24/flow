import { afterAll, beforeAll, expect } from 'vitest';
import { startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const cfo: { value: string } = { value: '' };

export const employee: { value: string } = { value: '' };

export const dina: { value: string } = { value: '' };

export const fadi: { value: string } = { value: '' };

export const farah: { value: string } = { value: '' };

beforeAll(async () => {
  h.value = await startHarness();
  cfo.value = await h.value.login('cfo');
  employee.value = await h.value.login('employee');
  dina.value = await h.value.login('deptmanager');
  fadi.value = await h.value.login('factorymanager');
  farah.value = await h.value.login('factorymanager2');
  // Two people who can hold the same stage at the same factory, so a hand-over between them is real.
  await h.value.pool.query('INSERT INTO user_sites (user_id, site_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [h.value.ids['factorymanager2'], h.value.sites.F1]);
}, 240_000);

afterAll(async () => {
  await h.value?.stop();
});

export async function paperAtFactoryStage(summary: string): Promise<{ id: string; version: number }> {
  const created = await h.value.call('POST', '/documents', {
    token: employee.value,
    body: { typeCode: 'PR', siteId: h.value.sites.F1, summary, amount: null, currency: 'EGP', payload: { description: 'Spare bearings for line 2', requiredBy: '2026-12-20' } },
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  const id = created.body.id as string;
  const submitted = await h.value.call('POST', `/documents/${id}/submit`, { token: employee.value, body: { version: created.body.version } });
  expect([200, 204]).toContain(submitted.status);
  const afterSubmit = await h.value.call('GET', `/documents/${id}`, { token: cfo.value });
  const approved = await h.value.call('POST', `/documents/${id}/approve`, { token: dina.value, body: { version: afterSubmit.body.version } });
  expect([200, 204], JSON.stringify(approved.body)).toContain(approved.status);
  const detail = await h.value.call('GET', `/documents/${id}`, { token: cfo.value });
  expect(detail.body.status).toBe('IN_REVIEW');
  expect(detail.body.currentStep).toBe(2);
  return { id, version: detail.body.version };
}

export const inboxHas = async (token: string, documentId: string): Promise<boolean> => {
  const r = await h.value.call('GET', '/inbox?limit=100', { token });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return JSON.stringify(r.body).includes(documentId);
};

export const openAssignee = async (documentId: string): Promise<string | null> => {
  const r = await h.value.pool.query<{ assignee_id: string | null }>(
    `SELECT assignee_id FROM step_instances WHERE document_id = $1 AND step_no = 2 AND decided_at IS NULL`,
    [documentId],
  );
  return r.rows[0]?.assignee_id ?? null;
};
