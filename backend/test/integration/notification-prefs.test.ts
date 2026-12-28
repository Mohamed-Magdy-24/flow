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

  it('validates quiet hours, digest and snooze writes', async () => {
    const put = (url: string, body: Record<string, unknown>) =>
      h.call('PUT', url, { token: tokens.employee!, body });
    // An enabled window with no length is refused; the same window stored
    // disabled is fine, since it holds nothing.
    expect((await put('/notification-prefs/quiet-hours',
      { enabled: true, startMinute: 600, endMinute: 600, timeZone: 'UTC' })).status).toBe(422);
    expect((await put('/notification-prefs/quiet-hours',
      { enabled: false, startMinute: 600, endMinute: 600, timeZone: 'UTC', digestMinutes: 0 })).status).toBe(200);
    // Only the offered digest windows exist; minutes stay inside the day.
    expect((await put('/notification-prefs/quiet-hours',
      { enabled: false, startMinute: 1320, endMinute: 420, timeZone: 'UTC', digestMinutes: 30 })).status).toBe(422);
    expect((await put('/notification-prefs/quiet-hours',
      { enabled: true, startMinute: 1440, endMinute: 420, timeZone: 'UTC' })).status).toBe(422);
    expect((await put('/notification-prefs/quiet-hours',
      { enabled: false, startMinute: 1320, endMinute: 420, timeZone: 'UTC', extra: 1 })).status).toBe(422);
    // Snooze ends in the future and within a week, or not at all.
    expect((await put('/notification-prefs/snooze',
      { until: new Date(Date.now() - 60_000).toISOString() })).status).toBe(422);
    expect((await put('/notification-prefs/snooze',
      { until: new Date(Date.now() + 8 * 86_400_000).toISOString() })).status).toBe(422);
    expect((await put('/notification-prefs/snooze', { until: 'tomorrow' })).status).toBe(422);
    const cleared = await put('/notification-prefs/snooze', { until: null });
    expect(cleared.status).toBe(200);
    expect(cleared.body.snoozedUntil).toBeNull();
  });

  it('mutes a privilege-change event like any other', async () => {
    expect((await h.call('PUT', '/notification-prefs',
      { token: tokens.employee!, body: { event: 'privilege_change_submitted', muted: true } })).status).toBe(204);
    const prefs = await h.call('GET', '/notification-prefs', { token: tokens.employee! });
    expect((prefs.body as { muted: string[] }).muted).toContain('privilege_change_submitted');
    expect((await h.call('PUT', '/notification-prefs',
      { token: tokens.employee!, body: { event: 'privilege_change_submitted', muted: false } })).status).toBe(204);
  });
});
