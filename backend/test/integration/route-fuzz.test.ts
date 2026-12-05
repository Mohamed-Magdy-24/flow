import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
let token: string;
const routes: Array<{ method: string; url: string }> = [];

beforeAll(async () => {
  h = await startHarness();
  token = await h.login('cfo');
  const seen = new Set<string>();
  const collect = h.app.printRoutes({ commonPrefix: false, includeHooks: false });
  // Lines look like "└── /api/v1/documents (GET, HEAD)". Rebuild each full path from the tree indentation.
  const stack: string[] = [];
  for (const line of collect.split('\n')) {
    const m = /^((?:│   |    )*)(?:├── |└── )(.*?)(?: \(([A-Z, ]+)\))?$/.exec(line);
    if (!m) continue;
    const depth = m[1]!.length / 4;
    stack.length = depth;
    stack[depth] = m[2]!;
    if (!m[3]) continue;
    const url = stack.join('').replace(/:[A-Za-z]+/g, '00000000-0000-0000-0000-000000000000');
    for (const method of m[3].split(', ')) {
      if (method === 'HEAD' || method === 'OPTIONS') continue;
      const key = `${method} ${url}`;
      if (!seen.has(key) && url.startsWith('/api/v1')) {
        seen.add(key);
        routes.push({ method, url });
      }
    }
  }
}, 180_000);
afterAll(async () => h?.stop());

const JUNK = [
  '{"a":"\\u0000"}',
  '{"version":"x","reason":123,"comment":[],"note":{}}',
  '[]',
  'null',
  '{"__proto__":{"x":1},"constructor":{"prototype":{"y":2}}}',
  `{"q":"${'a'.repeat(5000)}"}`,
];

describe('every route', () => {
  it('was discovered', () => {
    expect(routes.length).toBeGreaterThan(80);
  });

  it('answers junk bodies and junk ids with a client error, never a 500', async () => {
    const failures: string[] = [];
    for (const r of routes) {
      if (r.url.includes('/auth/')) continue;
      const bodies = r.method === 'GET' || r.method === 'DELETE' ? [undefined] : JUNK;
      for (const payload of bodies) {
        const res = await h.app.inject({
          method: r.method as 'GET',
          url: r.url + (r.method === 'GET' ? '?q=%00&page=-1&page_size=99999999999' : ''),
          headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
          ...(payload !== undefined ? { payload } : {}),
        });
        if (res.statusCode >= 500) failures.push(`${r.method} ${r.url} -> ${res.statusCode} for ${payload?.slice(0, 40) ?? 'no body'}`);
      }
    }
    expect(failures).toEqual([]);
  }, 170_000);
});
