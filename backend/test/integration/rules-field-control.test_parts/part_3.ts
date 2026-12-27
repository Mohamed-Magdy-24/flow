import { createServer } from 'node:http';
import { describe, expect, it } from 'vitest';
import { h, cfo, denyViewField, draft, SECRET } from './part_0.js';

describe('a field rule and the automation body', () => {
  it('names a hidden field in the left-out list the run page reads', async () => {
    const endpoint = await receiver();
    try {
      const created = await h.value.call('POST', '/automation/workflows', {
        token: cfo.value,
        body: { nameEn: 'Send the line', nameAr: 'أرسل البند', ownerUserId: h.value.ids['cfo'], actingUserId: h.value.ids['cfo'] },
      });
      expect(created.status, JSON.stringify(created.body)).toBe(201);
      const workflowId = created.body.id as string;
      const saved = await h.value.call('PUT', `/automation/workflows/${workflowId}/definition`, {
        token: cfo.value,
        body: {
          definition: {
            version: 1,
            nodes: [
              node('t', 'trigger', { type: 'paper_created', typeCodes: ['PR'] }),
              node('w', 'action', { action: 'webhook', url: `http://127.0.0.1:${endpoint.port}/line`, method: 'POST', headers: {}, body: '{"justification":"{{paper.field.justification}}","summary":"{{paper.summary}}"}' }),
              node('e', 'end', {}),
            ],
            edges: [{ from: 't', to: 'w', when: null }, { from: 'w', to: 'e', when: null }],
          },
        },
      });
      expect(saved.status, JSON.stringify(saved.body)).toBe(200);
      const published = await h.value.call('POST', `/automation/workflows/${workflowId}/publish`, { token: cfo.value, body: {} });
      expect(published.status, JSON.stringify({ saved: saved.body, published: published.body })).toBe(200);

      const hide = await denyViewField('justification');
      try {
        const before = endpoint.requests.length;
        await draft();
        await pumpUntil(h.value.services.automationEngine, async () => endpoint.requests.length > before);
        const sent = JSON.parse(endpoint.requests[endpoint.requests.length - 1]!.body) as Record<string, unknown>;
        // The key is gone from the body, not sent as an empty string.
        expect(sent.justification).toBeUndefined();
        expect(Object.keys(sent)).not.toContain('justification');
        expect(JSON.stringify(sent)).not.toContain(SECRET);

        // The run records what it left out, by name, in the list the run page shows.
        const attempts = await attemptsOfLatestRun(workflowId);
        expect(attempts[0]!.dropped_fields).toContain('justification');
        expect(JSON.stringify(attempts[0]!.request)).not.toContain(SECRET);
      } finally {
        await hide.drop();
      }
    } finally {
      await endpoint.close();
    }
  }, 120_000);
});

export function node(id: string, kind: string, config: Record<string, unknown>) {
  return { id, kind, labelEn: id, labelAr: id, x: 0, y: 0, config };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function pumpUntil(engine: { tick: () => Promise<unknown> }, check: () => Promise<boolean>, rounds = 80, gap = 60): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await engine.tick();
    if (await check()) return;
    await sleep(gap);
  }
  throw new Error('the engine did not reach the expected state');
}

export const attemptsOfLatestRun = async (workflowId: string) =>
  (await h.value.pool.query<{ request: unknown; dropped_fields: string[] }>(
    `SELECT a.request, a.dropped_fields FROM automation_step_attempts a
       JOIN automation_steps s ON s.id = a.step_id
       JOIN automation_runs r ON r.id = s.run_id
      WHERE r.workflow_id = $1 ORDER BY a.started_at DESC`,
    [workflowId],
  )).rows;

export async function receiver(): Promise<{ port: number; requests: { body: string }[]; close: () => Promise<void> }> {
  const requests: { body: string }[] = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += String(chunk)));
    req.on('end', () => {
      requests.push({ body });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"ok":true}');
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return {
    port,
    requests,
    close: () => new Promise<void>((resolve) => { server.closeAllConnections(); server.close(() => resolve()); }),
  };
}
