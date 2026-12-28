import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'cfo']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => { await h?.stop(); });

async function submittedPaper(summary: string): Promise<string> {
  const created = await h.call('POST', '/documents', {
    token: tokens.employee,
    body: {
      typeCode: 'CDV', siteId: h.sites.F1, summary, amount: '100.50', currency: 'EGP',
      payload: { payee: 'Delta', paymentMethod: 'transfer', purpose: 'Suggestions partial' },
    },
  });
  expect(created.status).toBe(201);
  const id = created.body.id as string;
  const draft = await h.call('GET', `/documents/${id}`, { token: tokens.employee });
  const submitted = await h.call('POST', `/documents/${id}/submit`, {
    token: tokens.employee, body: { version: draft.body.version },
  });
  expect(submitted.status, JSON.stringify(submitted.body)).toBe(204);
  return id;
}

describe('suggestions partial (#45/#38/#22/#21/#23)', () => {
  it('waiting reason: only the holder writes it, everyone who can open reads it', async () => {
    const id = await submittedPaper('Waiting reason paper');
    const refused = await h.call('PUT', `/documents/${id}/waiting-reason`, {
      token: tokens.employee, body: { reason: 'Not my stage' },
    });
    expect(refused.status).toBe(403);

    const set = await h.call('PUT', `/documents/${id}/waiting-reason`, {
      token: tokens.deptmanager, body: { reason: 'Waiting for the supplier invoice' },
    });
    expect(set.status, JSON.stringify(set.body)).toBe(200);
    expect(set.body.waitingReason.reason).toBe('Waiting for the supplier invoice');

    const detail = await h.call('GET', `/documents/${id}`, { token: tokens.employee });
    expect(detail.body.waitingReason.reason).toBe('Waiting for the supplier invoice');
    expect(detail.body.actions.waitingReason).toBe(false);
    // No decided stage in this cycle yet: no forecast is invented.
    expect(detail.body.forecast).toBeNull();

    // One decided stage of the same cycle is enough history to estimate from.
    await h.pool.query(
      `INSERT INTO step_instances (document_id, step_no, revision, assigned_at, decided_at, decision)
       VALUES ($1, 1, 99, now() - interval '10 hours', now(), 'approved')`,
      [id],
    );
    const withForecast = await h.call('GET', `/documents/${id}`, { token: tokens.employee });
    expect(withForecast.body.forecast).not.toBeNull();
    expect(withForecast.body.forecast.samples).toBeGreaterThanOrEqual(1);
    expect(new Date(withForecast.body.forecast.estimatedAt).getTime()).toBeGreaterThan(Date.now());

    const cleared = await h.call('PUT', `/documents/${id}/waiting-reason`, {
      token: tokens.deptmanager, body: { reason: null },
    });
    expect(cleared.body.waitingReason).toBeNull();
  });

  it('mention: names a person who can open the paper and tells them; refuses one who cannot', async () => {
    const id = await submittedPaper('Mention paper');
    const posted = await h.call('POST', `/documents/${id}/messages`, {
      token: tokens.employee,
      body: { body: 'Please look at this one', mentionUserIds: [h.ids.cfo] },
    });
    expect(posted.status, JSON.stringify(posted.body)).toBe(201);
    expect(posted.body.mentions).toEqual([{ id: h.ids.cfo, name: expect.any(String) }]);

    const notes = await h.pool.query(
      `SELECT event FROM notifications WHERE user_id = $1 AND document_id = $2 AND event = 'chat_mention'`,
      [h.ids.cfo, id],
    );
    expect(notes.rowCount).toBe(1);

    // employee2 is at the other factory and may not open this paper: the
    // mention must not leak it to them.
    const leaked = await h.call('POST', `/documents/${id}/messages`, {
      token: tokens.employee,
      body: { body: 'Secret', mentionUserIds: [h.ids.employee2] },
    });
    expect(leaked.status).toBe(422);
    const leakedNotes = await h.pool.query(
      `SELECT 1 FROM notifications WHERE user_id = $1 AND document_id = $2`,
      [h.ids.employee2, id],
    );
    expect(leakedNotes.rowCount).toBe(0);
  });

  it('quiet hours and snooze hold the push, never the notification row', async () => {
    const id = await submittedPaper('Quiet paper');
    await h.pool.query(
      `INSERT INTO push_subscriptions (user_id, channel, fingerprint, sealed)
       VALUES ($1, 'fcm', repeat('a', 64), 'sealed-test')
       ON CONFLICT (fingerprint) DO NOTHING`,
      [h.ids.cfo],
    );
    const snoozed = await h.call('PUT', '/notification-prefs/snooze', {
      token: tokens.cfo, body: { until: new Date(Date.now() + 3_600_000).toISOString() },
    });
    expect(snoozed.status, JSON.stringify(snoozed.body)).toBe(200);
    expect(snoozed.body.snoozedUntil).toBeTruthy();

    const posted = await h.call('POST', `/documents/${id}/messages`, {
      token: tokens.employee,
      body: { body: 'While you snooze', mentionUserIds: [h.ids.cfo] },
    });
    expect(posted.status).toBe(201);

    const held = await h.pool.query(
      `SELECT pd.next_attempt_at FROM push_deliveries pd
         JOIN notifications n ON n.id = pd.notification_id
        WHERE n.user_id = $1 AND n.document_id = $2 AND n.event = 'chat_mention'`,
      [h.ids.cfo, id],
    );
    expect(held.rowCount).toBe(1);
    expect(new Date(held.rows[0].next_attempt_at).getTime()).toBeGreaterThan(Date.now() + 50 * 60_000);
    // The row itself is listed for the recipient right away.
    const listed = await h.call('GET', '/notifications?page_size=100', { token: tokens.cfo });
    expect(listed.body.items.some((n: { event: string; documentId: string }) =>
      n.event === 'chat_mention' && n.documentId === id)).toBe(true);

    const badZone = await h.call('PUT', '/notification-prefs/quiet-hours', {
      token: tokens.cfo,
      body: { enabled: true, startMinute: 1320, endMinute: 420, timeZone: 'Not/AZone' },
    });
    expect(badZone.status).toBe(422);
    await h.call('PUT', '/notification-prefs/snooze', { token: tokens.cfo, body: { until: null } });
  });

  it('digest batches a mention push to the next boundary, never a paper awaiting decision', async () => {
    for (const [key, userId] of [['cfo', h.ids.cfo], ['deptmanager', h.ids.deptmanager]] as const) {
      await h.pool.query(
        `INSERT INTO push_subscriptions (user_id, channel, fingerprint, sealed)
         VALUES ($1, 'fcm', $2, 'sealed-test') ON CONFLICT (fingerprint) DO NOTHING`,
        [userId, key === 'cfo' ? 'a'.repeat(64) : 'c'.repeat(64)],
      );
      const set = await h.call('PUT', '/notification-prefs/quiet-hours', {
        token: tokens[key],
        body: { enabled: false, startMinute: 1320, endMinute: 420, timeZone: 'UTC', digestMinutes: 720 },
      });
      expect(set.status, JSON.stringify(set.body)).toBe(200);
      expect(set.body.digestMinutes).toBe(720);
    }
    // A save without the digest choice (mobile) keeps the stored window.
    const kept = await h.call('PUT', '/notification-prefs/quiet-hours', {
      token: tokens.cfo,
      body: { enabled: false, startMinute: 1320, endMinute: 420, timeZone: 'UTC' },
    });
    expect(kept.body.digestMinutes).toBe(720);

    const id = await submittedPaper('Digest paper');
    const awaiting = await h.pool.query(
      `SELECT pd.next_attempt_at FROM push_deliveries pd
         JOIN notifications n ON n.id = pd.notification_id
        WHERE n.user_id = $1 AND n.document_id = $2 AND n.event = 'awaiting_action'`,
      [h.ids.deptmanager, id],
    );
    expect(awaiting.rowCount).toBe(1);
    expect(new Date(awaiting.rows[0].next_attempt_at).getTime()).toBeLessThanOrEqual(Date.now() + 60_000);

    await h.call('POST', `/documents/${id}/messages`, {
      token: tokens.employee, body: { body: 'Digest mention', mentionUserIds: [h.ids.cfo] },
    });
    const batched = await h.pool.query(
      `SELECT pd.next_attempt_at FROM push_deliveries pd
         JOIN notifications n ON n.id = pd.notification_id
        WHERE n.user_id = $1 AND n.document_id = $2 AND n.event = 'chat_mention'`,
      [h.ids.cfo, id],
    );
    expect(batched.rowCount).toBe(1);
    const at = new Date(batched.rows[0].next_attempt_at);
    expect(at.getTime()).toBeGreaterThan(Date.now());
    expect(at.getUTCMinutes()).toBe(0);
    expect(at.getUTCHours() % 12).toBe(0);

    for (const key of ['cfo', 'deptmanager']) {
      await h.call('PUT', '/notification-prefs/quiet-hours', {
        token: tokens[key],
        body: { enabled: false, startMinute: 1320, endMinute: 420, timeZone: 'UTC', digestMinutes: 0 },
      });
    }
  });

  it('single session: turning it on ends the others, and a new sign-in ends the previous', async () => {
    const first = await h.login('employee');
    const second = await h.login('employee');
    expect((await h.call('GET', '/me', { token: first })).status).toBe(200);

    const on = await h.call('PUT', '/me/single-session', { token: second, body: { enabled: true } });
    expect(on.body).toEqual({ enabled: true });
    expect((await h.call('GET', '/me', { token: first })).status).toBe(401);
    expect((await h.call('GET', '/me', { token: second })).status).toBe(200);

    const third = await h.login('employee');
    expect((await h.call('GET', '/me', { token: second })).status).toBe(401);
    expect((await h.call('GET', '/me', { token: third })).status).toBe(200);

    const off = await h.call('PUT', '/me/single-session', { token: third, body: { enabled: false } });
    expect(off.body).toEqual({ enabled: false });
    tokens.employee = third;
  });
});
