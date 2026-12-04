import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { htmlToPdf } from '../../src/infrastructure/pdf/voucher-pdf.js';
import { CHROME_PATH, startHarness, type Harness } from './harness.js';

// PDF export runs Chromium with its sandbox on. Some hosts cannot start that sandbox (this container
// included), so the suite first runs the production renderer once as a probe:
// - the sandbox works: every PDF test runs;
// - the sandbox does not work here (local run): the PDF tests are reported as skipped, with the reason;
// - the sandbox does not work in CI (CI=true): the suite fails. CI is where the sandbox has to work,
//   so a missing renderer is never a silent pass there.
// The sandbox is never switched off for these tests.
const IN_CI = process.env.CI === 'true';

let h: Harness;
let pdfUnavailable: string | null = null;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2']) tokens[key] = await h.login(key);
  try {
    await htmlToPdf('<p>sandbox probe</p>', CHROME_PATH);
  } catch {
    pdfUnavailable = `Chromium ("${CHROME_PATH}") cannot start with its sandbox in this environment. PDF export tests run in CI, where the sandbox works.`;
    console.warn(`[pdf.test] skipped: ${pdfUnavailable}`);
  }
  if (pdfUnavailable && IN_CI) throw new Error(`PDF export tests cannot run in CI: ${pdfUnavailable}`);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('document PDF export', () => {
  it('returns a real PDF for a document the caller can view, in EN and AR', async (ctx) => {
    if (pdfUnavailable) ctx.skip(pdfUnavailable);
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

  // This check returns 404 before any rendering, so it runs on every host.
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
