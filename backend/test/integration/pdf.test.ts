import { spawnSync } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

// The PDF path needs a Chromium binary (CHROME_PATH, default 'chromium'). Skip with a clear message when it is missing.
const chrome = process.env.CHROME_PATH ?? 'chromium';
const hasChrome = spawnSync(chrome, ['--version'], { stdio: 'ignore' }).status === 0;
if (!hasChrome) console.warn(`[pdf.test] Chromium not found at "${chrome}", PDF export tests are skipped`);

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe.skipIf(!hasChrome)('document PDF export', () => {
  it('returns a real PDF for a document the caller can view, in EN and AR', async () => {
    const r = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PCV', siteId: h.sites.F1, summary: 'PDF export test', amount: '250', currency: 'EGP', payload: { payee: 'Corner Shop', purpose: 'Cleaning supplies' } },
    });
    const { id } = r.body as { id: string };

    const en = await h.call('GET', `/documents/${id}/pdf`, { token: tokens.employee!, raw: true });
    expect(en.status).toBe(200);
    expect(en.headers!['content-type']).toContain('application/pdf');
    expect((en.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');

    const ar = await h.call('GET', `/documents/${id}/pdf?lang=ar`, { token: tokens.employee!, raw: true });
    expect(ar.status).toBe(200);
    expect((ar.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('hides the PDF from a user who cannot see the document', async () => {
    const r = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PCV', siteId: h.sites.F1, summary: 'PDF privacy test', amount: '100', currency: 'EGP', payload: { payee: 'Shop', purpose: 'Tea' } },
    });
    const { id } = r.body as { id: string };
    const denied = await h.call('GET', `/documents/${id}/pdf`, { token: tokens.employee2!, raw: true });
    expect(denied.status).toBe(404);
  });
});
