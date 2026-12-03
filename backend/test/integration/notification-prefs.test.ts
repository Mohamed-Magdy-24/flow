import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const act = async (id: string, as: string, action: string, body: Record<string, unknown> = {}) => {
  const d = await h.call('GET', `/documents/${id}`, { token: tokens[as]! });
  const version = (d.body as { version: number }).version;
  return h.call('POST', `/documents/${id}/${action}`, { token: tokens[as]!, body: { version, ...body } });
};

const returnedFor = async (docId: string) => {
  const r = await h.call('GET', '/notifications?page_size=100', { token: tokens.employee! });
  const items = (r.body as { items: { event: string; documentId: string | null }[] }).items;
  return items.filter((n) => n.event === 'returned' && n.documentId === docId).length;
};

describe('notification preferences', () => {
  it('mutes and unmutes a single event for the current user only', async () => {
    expect((await h.call('PUT', '/notification-prefs', { token: tokens.employee!, body: { event: 'returned', muted: true } })).status).toBe(204);
    const prefs = await h.call('GET', '/notification-prefs', { token: tokens.employee! });
    expect((prefs.body as { muted: string[] }).muted).toContain('returned');
    const other = await h.call('GET', '/notification-prefs', { token: tokens.deptmanager! });
    expect((other.body as { muted: string[] }).muted).not.toContain('returned');

    const r = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PR', siteId: h.sites.F1, summary: 'Muted return notification check', amount: null, currency: null, payload: { description: 'Cables', requiredBy: '2026-12-20' } },
    });
    const { id } = r.body as { id: string };
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    expect((await act(id, 'deptmanager', 'return', { comment: 'Please fix quantities' })).status).toBe(204);
    expect(await returnedFor(id)).toBe(0);

    expect((await h.call('PUT', '/notification-prefs', { token: tokens.employee!, body: { event: 'returned', muted: false } })).status).toBe(204);
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    expect((await act(id, 'deptmanager', 'return', { comment: 'Still wrong' })).status).toBe(204);
    expect(await returnedFor(id)).toBe(1);
  });

  it('rejects unknown events and extra fields', async () => {
    expect((await h.call('PUT', '/notification-prefs', { token: tokens.employee!, body: { event: 'nonsense', muted: true } })).status).toBe(422);
    expect((await h.call('PUT', '/notification-prefs', { token: tokens.employee!, body: { event: 'returned', muted: true, extra: 1 } })).status).toBe(422);
  });
});
