import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};
let base = '';

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager']) tokens[key] = await h.login(key);
  await h.app.listen({ port: 0, host: '127.0.0.1' });
  const addr = h.app.server.address() as { port: number };
  base = `ws://127.0.0.1:${addr.port}/api/v1/ws`;
}, 180_000);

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
    const dept = new WebSocket(`${base}?token=${tokens.deptmanager}`);
    await new Promise((res) => dept.once('open', res));
    const stranger = new WebSocket(`${base}?token=${tokens.employee}`);
    await new Promise((res) => stranger.once('open', res));

    // employee submits a PR: the dept manager gets an awaiting_action notification
    const r = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PR', siteId: h.sites.F1, summary: 'Realtime ping check', amount: null, currency: null, payload: { description: 'Valves', requiredBy: '2026-12-20' } },
    });
    const { id } = r.body as { id: string };
    const d = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    const version = (d.body as { version: number }).version;

    const waitPing = nextMessage(dept);
    await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version } });
    const msg = await waitPing;
    expect(msg.type).toBe('invalidate');

    // the submitter is not a recipient of awaiting_action: no ping for them
    await expect(nextMessage(stranger, 1500)).rejects.toThrow('no realtime message');
    dept.close();
    stranger.close();
  });

  it('rejects a bad token at the handshake', async () => {
    const ws = new WebSocket(`${base}?token=garbage`);
    const code = await new Promise<number>((res) => ws.once('close', res));
    expect(code).toBe(4401);
  });
});
