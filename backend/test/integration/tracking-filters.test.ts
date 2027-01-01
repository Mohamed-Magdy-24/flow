import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * His words for the tracking screen: "a strong, simple, organized filter system side by side: time,
 * date, day and hour, paper type, who currently holds it, and how long it has been waiting." The list
 * endpoint took only the waiting time; it takes the paper type and the holder now, and each narrows the
 * same list without widening what the person may see.
 */
let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'employee', 'accountsadmin']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => { await h?.stop(); });

async function submitted(typeCode: string, summary: string, as = 'employee'): Promise<string> {
  const c = await h.call('POST', '/documents', {
    token: tokens[as]!,
    body: { typeCode, siteId: h.sites.F1, summary, amount: '10.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'transfer', purpose: 'Filter' } },
  });
  expect(c.status, `creating a ${typeCode} paper`).toBe(201);
  const sent = await h.call('POST', `/documents/${c.body.id}/submit`, { token: tokens[as]!, body: { version: c.body.version } });
  expect(sent.status, `submitting a ${typeCode} paper`).toBe(204);
  return c.body.id as string;
}

const ids = (body: unknown) => (body as { items: { id: string; typeCode: string; roleCode: string }[] }).items;

describe('the tracking list answers its filters', () => {
  it('narrows by paper type, and returns nothing for a type that has no paper waiting', async () => {
    const cdv = await submitted('CDV', 'A voucher');
    const all = await h.call('GET', '/tracking/stuck?hours=0', { token: tokens.cfo! });
    expect(all.status).toBe(200);
    expect(ids(all.body).map((i) => i.id)).toContain(cdv);

    const onlyCdv = await h.call('GET', '/tracking/stuck?hours=0&type=CDV', { token: tokens.cfo! });
    expect(ids(onlyCdv.body).map((i) => i.id)).toContain(cdv);
    expect(ids(onlyCdv.body).every((i) => i.typeCode === 'CDV')).toBe(true);

    const none = await h.call('GET', '/tracking/stuck?hours=0&type=ZZZ', { token: tokens.cfo! });
    expect(none.status).toBe(200);
    expect(ids(none.body)).toEqual([]);
  });

  it('narrows by who is holding it, and keeps a filter that matches nobody empty', async () => {
    const cdv = await submitted('CDV', 'Held by a stage');
    const all = await h.call('GET', '/tracking/stuck?hours=0&type=CDV', { token: tokens.cfo! });
    const holder = ids(all.body).find((i) => i.id === cdv)!.roleCode;
    expect(holder).toBeTruthy();

    const mine = await h.call('GET', `/tracking/stuck?hours=0&holder=${encodeURIComponent(holder)}`, { token: tokens.cfo! });
    expect(ids(mine.body).every((i) => i.roleCode === holder)).toBe(true);
    expect(ids(mine.body).map((i) => i.id)).toContain(cdv);

    const nobody = await h.call('GET', '/tracking/stuck?hours=0&holder=no-such-holder', { token: tokens.cfo! });
    expect(nobody.status).toBe(200);
    expect(ids(nobody.body)).toEqual([]);
  });

  it('narrows by the days the paper has been sitting there, and refuses a range that crosses', async () => {
    const cdv = await submitted('CDV', 'Sitting since a known day');
    // The day it reached the stage is placed exactly where the filter has to find it.
    await h.pool.query(
      `UPDATE step_instances SET assigned_at = '2026-03-10T09:00:00Z'
        WHERE document_id = $1 AND decided_at IS NULL`,
      [cdv],
    );
    const inside = await h.call('GET', '/tracking/stuck?hours=0&from=2026-03-10&to=2026-03-10', { token: tokens.cfo! });
    expect(inside.status).toBe(200);
    expect(ids(inside.body).map((i) => i.id)).toContain(cdv);

    const before = await h.call('GET', '/tracking/stuck?hours=0&to=2026-03-09', { token: tokens.cfo! });
    expect(ids(before.body).map((i) => i.id)).not.toContain(cdv);
    const after = await h.call('GET', '/tracking/stuck?hours=0&from=2026-03-11', { token: tokens.cfo! });
    expect(ids(after.body).map((i) => i.id)).not.toContain(cdv);

    expect((await h.call('GET', '/tracking/stuck?hours=0&from=2026-03-10&to=2026-03-01', { token: tokens.cfo! })).status).toBe(422);
    expect((await h.call('GET', '/tracking/stuck?hours=0&from=2026-02-30', { token: tokens.cfo! })).status).toBe(422);
  });

  it('still refuses the whole screen to a person without the capability, filters or not', async () => {
    expect((await h.call('GET', '/tracking/stuck?hours=0&type=CDV', { token: tokens.employee! })).status).toBe(403);
  });
});
