import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { systemRoutes } from '../../src/interfaces/http/routes/system-routes.js';
import type { Services } from '../../src/interfaces/http/context.js';

function appWith(opts: { dbOk: boolean; listenerConnected: boolean }) {
  const app = Fastify();
  const s = {
    pool: { query: async () => { if (!opts.dbOk) throw new Error('down'); return { rows: [] }; } },
    hub: { listenerConnected: opts.listenerConnected },
  } as unknown as Services;
  systemRoutes(app, s);
  return app;
}

describe('GET /ready', () => {
  it('reports the realtime listener as connected', async () => {
    const app = appWith({ dbOk: true, listenerConnected: true });
    const res = await app.inject({ method: 'GET', url: '/ready' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ready', realtime: 'connected' });
    await app.close();
  });

  it('keeps answering ready while the listener reconnects', async () => {
    const app = appWith({ dbOk: true, listenerConnected: false });
    const res = await app.inject({ method: 'GET', url: '/ready' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ready', realtime: 'reconnecting' });
    await app.close();
  });

  it('returns 503 when the database does not answer', async () => {
    const app = appWith({ dbOk: false, listenerConnected: true });
    const res = await app.inject({ method: 'GET', url: '/ready' });
    expect(res.statusCode).toBe(503);
    await app.close();
  });
});
