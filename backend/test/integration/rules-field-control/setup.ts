import { afterAll, beforeAll, expect } from 'vitest';
import { htmlToPdf } from '../../../src/infrastructure/pdf/voucher-pdf.js';
import { CHROME_PATH, startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const cfo: { value: string } = { value: '' };

// The checker for the CFO's privilege-expanding rule changes (maker-checker).
const gm: { value: string } = { value: '' };

export const employee: { value: string } = { value: '' };

export const otherFactory: { value: string } = { value: '' };

export const SECRET = 'Budget line 42';

export const pdfUnavailable: { value: string | null } = { value: null };

beforeAll(async () => {
  h.value = await startHarness();
  cfo.value = await h.value.login('cfo');
  gm.value = await h.value.login('gm');
  employee.value = await h.value.login('employee');
  // A person in the other factory: the paper is not theirs to see at all.
  otherFactory.value = await h.value.login('employee2');
  try {
    await htmlToPdf('<p>sandbox probe</p>', CHROME_PATH);
  } catch {
    pdfUnavailable.value = `Chromium ("${CHROME_PATH}") cannot start with its sandbox in this environment.`;
    console.warn(`[rules-field-control] PDF half skipped: ${pdfUnavailable.value}`);
  }
  if (pdfUnavailable.value && process.env.CI === 'true') throw new Error(`PDF export tests cannot run in CI: ${pdfUnavailable.value}`);
}, 180_000);

afterAll(async () => {
  await h.value?.stop();
});

export const draft = async (payload: Record<string, unknown> = { description: 'Stationery', requiredBy: '2026-12-31', justification: SECRET }, amount = '600.00') => {
  const made = await h.value.call('POST', '/documents', {
    token: employee.value,
    body: { typeCode: 'PR', siteId: h.value.sites.F1, summary: 'Field control', amount, currency: 'EGP', payload },
  });
  expect(made.status, JSON.stringify(made.body)).toBe(201);
  return made.body as { id: string; version: number };
};

export async function rule(body: Record<string, unknown>): Promise<{ code: string; drop: () => Promise<void> }> {
  const made = await h.value.call('POST', '/rules', { token: cfo.value, body });
  // Maker-checker: creating an allow waits for the GM to check it; a deny lands at once.
  let created = made.body as { id: string; code: string };
  if (made.status === 202) {
    const checked = await h.value.call('POST', `/privilege-changes/${made.body.privilegeChangeRequestId}/approve`, { token: gm.value, body: {} });
    expect(checked.status, JSON.stringify(checked.body)).toBe(200);
    created = checked.body.result as { id: string; code: string };
  } else {
    expect(made.status, JSON.stringify(made.body)).toBe(201);
  }
  const id = created.id;
  return {
    code: created.code,
    drop: async () => {
      const removed = await h.value.call('DELETE', `/rules/${id}`, { token: cfo.value });
      // Deleting a deny is an expansion, so it also waits for the GM; without the
      // check the rule stays live and leaks into the next test.
      if (removed.status === 202) {
        const checked = await h.value.call('POST', `/privilege-changes/${removed.body.privilegeChangeRequestId}/approve`, { token: gm.value, body: {} });
        expect(checked.status, JSON.stringify(checked.body)).toBe(200);
      } else {
        expect(removed.status, JSON.stringify(removed.body)).toBe(204);
      }
    },
  };
}

export const denyViewField = (name: string, condition?: Record<string, unknown>) =>
  rule({ subject: { kind: 'everyone' }, action: 'documents.viewField', resource: { kind: 'field', name }, ...(condition ? { condition } : {}), effect: 'deny', note: `hide ${name}` });

export const denyEditField = (name: string) =>
  rule({ subject: { kind: 'everyone' }, action: 'documents.editField', resource: { kind: 'field', name }, effect: 'deny', note: `no writing ${name}` });
