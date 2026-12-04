import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { NotificationRepository } from '../../src/infrastructure/repositories/notification-repository.js';
import { startHarness, type Harness } from './harness.js';

/**
 * Realtime isolation. A factory 1 account must never receive a notification row, a socket ping, chat or a document
 * that belongs to factory 2, and rows about factory 2 documents must disappear once the account loses that factory.
 * Pings carry no data: only { type, at }.
 */
let h: Harness;
const tok: Record<string, string> = {};
let base = '';
const sockets: Record<string, { ws: WebSocket; got: Record<string, unknown>[] }> = {};

const KEYS = ['employee', 'deptmanager', 'factorymanager', 'employee2', 'deptmanager2', 'cfo'] as const;

beforeAll(async () => {
  h = await startHarness();
  for (const k of KEYS) tok[k] = await h.login(k);
  await h.app.listen({ port: 0, host: '127.0.0.1' });
  const addr = h.app.server.address() as { port: number };
  base = `ws://127.0.0.1:${addr.port}/api/v1/ws`;
  for (const k of KEYS) {
    const r = await h.call('POST', '/realtime/ticket', { token: tok[k]! });
    const ws = new WebSocket(`${base}?ticket=${(r.body as { ticket: string }).ticket}`);
    const got: Record<string, unknown>[] = [];
    ws.on('message', (data) => got.push(JSON.parse(String(data)) as Record<string, unknown>));
    await new Promise((res, rej) => {
      ws.once('open', res);
      ws.once('error', rej);
    });
    sockets[k] = { ws, got };
  }
}, 180_000);

afterAll(async () => {
  for (const s of Object.values(sockets)) s.ws.close();
  await h?.stop();
});

const settle = (ms = 1500) => new Promise((r) => setTimeout(r, ms));
const clear = () => Object.values(sockets).forEach((s) => (s.got.length = 0));
const waitFor = async (k: string, ms = 8000) => {
  const end = Date.now() + ms;
  while (sockets[k]!.got.length === 0 && Date.now() < end) await settle(50);
  return sockets[k]!.got.length;
};

async function draftAndSubmit(as: string, siteId: string, summary: string): Promise<string> {
  const r = await h.call('POST', '/documents', {
    token: tok[as]!,
    body: { typeCode: 'PR', siteId, summary, amount: null, currency: null, payload: { description: 'Valves', requiredBy: '2026-12-20' } },
  });
  const id = (r.body as { id: string }).id;
  const d = await h.call('GET', `/documents/${id}`, { token: tok[as]! });
  const s = await h.call('POST', `/documents/${id}/submit`, { token: tok[as]!, body: { version: (d.body as { version: number }).version } });
  expect(s.status).toBe(204);
  return id;
}

describe('realtime isolation between factories', () => {
  let docB = '';

  it('an F2 submission pings F2 approvers only; no F1 socket gets a ping', async () => {
    clear();
    docB = await draftAndSubmit('employee2', h.sites.F2, 'MARK-RT-F2 submission');
    expect(await waitFor('deptmanager2')).toBeGreaterThan(0);
    const msg = sockets.deptmanager2!.got[0]!;
    expect(msg.type).toBe('invalidate');
    expect(Object.keys(msg).sort()).toEqual(['at', 'type']);
    await settle();
    for (const k of ['employee', 'deptmanager', 'factorymanager'] as const) {
      expect(sockets[k]!.got, `${k} must not receive F2 events`).toHaveLength(0);
    }
  });

  it('no F2 notification row or ping is stored for an F1 account, even when called directly', async () => {
    clear();
    const repo = new NotificationRepository();
    await repo.insertMany(h.pool, [{ userId: h.ids.deptmanager!, documentId: docB, event: 'chat_message', payload: { x: 1 } }]);
    await settle(800);
    const rows = await h.pool.query('SELECT 1 FROM notifications WHERE user_id = $1 AND document_id = $2', [h.ids.deptmanager, docB]);
    expect(rows.rowCount).toBe(0);
    expect(sockets.deptmanager!.got).toHaveLength(0);
  });

  it('the CFO (global role) still sees F2 notifications and pings', async () => {
    clear();
    const repo = new NotificationRepository();
    await repo.insertMany(h.pool, [{ userId: h.ids.cfo!, documentId: docB, event: 'chat_message', payload: {} }]);
    expect(await waitFor('cfo')).toBeGreaterThan(0);
    const rows = await h.pool.query('SELECT 1 FROM notifications WHERE user_id = $1 AND document_id = $2', [h.ids.cfo, docB]);
    expect(rows.rowCount).toBe(1);
  });

  it('chat to a former approver stops once their factory access is removed, and old rows are hidden', async () => {
    // deptmanager2 (F2) approves step 1, which makes them a chat recipient on the document.
    const d = await h.call('GET', `/documents/${docB}`, { token: tok.deptmanager2! });
    const a = await h.call('POST', `/documents/${docB}/approve`, { token: tok.deptmanager2!, body: { version: (d.body as { version: number }).version } });
    expect(a.status).toBe(204);

    // positive control: while they still have F2, a chat message from the creator reaches them and is listed
    clear();
    const m1 = await h.call('POST', `/documents/${docB}/messages`, { token: tok.employee2!, body: { body: 'MARK-RT-F2 chat one' } });
    expect(m1.status).toBe(201);
    expect(await waitFor('deptmanager2')).toBeGreaterThan(0);
    const before = await h.call('GET', '/notifications', { token: tok.deptmanager2! });
    const visibleBefore = (before.body as { items: { documentId: string | null }[] }).items.filter((x) => x.documentId === docB);
    expect(visibleBefore.length).toBeGreaterThan(0);

    // access removed: the factory 2 link goes away
    await h.pool.query('DELETE FROM user_sites WHERE user_id = $1 AND site_id = $2', [h.ids.deptmanager2, h.sites.F2]);
    const countChat = async () =>
      (await h.pool.query("SELECT count(*)::int AS n FROM notifications WHERE user_id = $1 AND document_id = $2 AND event = 'chat_message'", [h.ids.deptmanager2, docB])).rows[0].n as number;
    const chatRowsBefore = await countChat();

    clear();
    const m2 = await h.call('POST', `/documents/${docB}/messages`, { token: tok.employee2!, body: { body: 'MARK-RT-F2 chat two' } });
    expect(m2.status).toBe(201);
    await settle();
    expect(sockets.deptmanager2!.got, 'no ping after access is removed').toHaveLength(0);
    expect(await countChat()).toBe(chatRowsBefore);

    const after = await h.call('GET', '/notifications', { token: tok.deptmanager2! });
    const visibleAfter = (after.body as { items: { documentId: string | null }[] }).items.filter((x) => x.documentId === docB);
    expect(visibleAfter).toHaveLength(0);
  });
});
