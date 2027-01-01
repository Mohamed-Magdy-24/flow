import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};
let base = '';

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2', 'deptmanager']) tokens[key] = await h.login(key);
  await h.app.listen({ port: 0, host: '127.0.0.1' });
  const addr = h.app.server.address() as { port: number };
  base = `ws://127.0.0.1:${addr.port}/api/v1/ws`;
}, 180_000);

async function ticketFor(key: string): Promise<string> {
  const r = await h.call('POST', '/realtime/ticket', { token: tokens[key]! });
  expect(r.status).toBe(200);
  return (r.body as { ticket: string }).ticket;
}

const closeCodeOf = (ws: WebSocket): Promise<number> => new Promise((res) => ws.once('close', (code) => res(code)));

afterAll(async () => {
  await h?.stop();
});

const nextMessage = (ws: WebSocket, ms = 8000): Promise<Record<string, unknown>> =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('no realtime message in time')), ms);
    ws.once('message', (data) => {
      clearTimeout(timer);
      resolve(JSON.parse(String(data)) as Record<string, unknown>);
    });
  });

describe('realtime updates', () => {
  it('pushes an invalidate ping to a notified user and not to a stranger', async () => {
    const dept = new WebSocket(`${base}?ticket=${await ticketFor('deptmanager')}`);
    await new Promise((res) => dept.once('open', res));
    // A person with no seat on this paper and no relation to it: the stranger in this test.
    const stranger = new WebSocket(`${base}?ticket=${await ticketFor('employee2')}`);
    await new Promise((res) => stranger.once('open', res));
    // The person who raised the paper: he hears about the stage it moved to (his cycle cases), so he is
    // a recipient now, where before this rule he was not.
    const creator = new WebSocket(`${base}?ticket=${await ticketFor('employee')}`);
    await new Promise((res) => creator.once('open', res));

    // employee submits a PR: the dept manager gets an awaiting_action notification
    const r = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PR', siteId: h.sites.F1, summary: 'Realtime ping check', amount: null, currency: null, payload: { description: 'Valves', requiredBy: '2026-12-20' } },
    });
    const { id } = r.body as { id: string };
    const d = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    const version = (d.body as { version: number }).version;

    // Both listeners are attached before the paper moves: a ping that arrives while nobody is listening
    // is not buffered, and the creator's ping lands in the same instant as the manager's.
    const waitPing = nextMessage(dept);
    const creatorPing = nextMessage(creator);
    await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version } });
    const msg = await waitPing;
    expect(msg.type).toBe('invalidate');

    // The creator is told the paper moved, so he is pinged; someone unrelated to it is not.
    expect((await creatorPing).type).toBe('invalidate');
    await expect(nextMessage(stranger, 1500)).rejects.toThrow('no realtime message');
    dept.close();
    creator.close();
    stranger.close();
  });

  it('rejects a missing or made-up ticket at the handshake', async () => {
    expect(await closeCodeOf(new WebSocket(base))).toBe(4401);
    expect(await closeCodeOf(new WebSocket(`${base}?ticket=garbage`))).toBe(4401);
  });

  it('does not accept an access token in the URL in place of a ticket', async () => {
    expect(await closeCodeOf(new WebSocket(`${base}?ticket=${tokens.employee}`))).toBe(4401);
    expect(await closeCodeOf(new WebSocket(`${base}?token=${tokens.employee}`))).toBe(4401);
  });

  it('accepts a ticket once only', async () => {
    const ticket = await ticketFor('employee');
    const first = new WebSocket(`${base}?ticket=${ticket}`);
    await new Promise((res) => first.once('open', res));
    expect(await closeCodeOf(new WebSocket(`${base}?ticket=${ticket}`))).toBe(4401);
    first.close();
  });

  it('refuses a socket from a web origin that is not allowed', async () => {
    const ws = new WebSocket(`${base}?ticket=${await ticketFor('employee')}`, { headers: { Origin: 'https://evil.example' } });
    expect(await closeCodeOf(ws)).toBe(4403);
  });

  it('requires a signed-in user to request a ticket', async () => {
    const r = await h.call('POST', '/realtime/ticket', {});
    expect(r.status).toBe(401);
  });
});
