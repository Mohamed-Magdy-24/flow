import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * His words: the rules are the nerve of the software, and a user must never see a feature he has no
 * permission for. The screens filter by the same capabilities the routes check, so the other half of
 * that promise is here: the server refuses the call itself, whatever the screen happens to draw.
 *
 * The positive control matters as much as the refusals - the administrator who holds the capability
 * gets through on the same routes, so a refusal below is about the role and not about a broken route.
 */
let h: Harness;
const tokens: Record<string, string> = {};
let targetUserId = '';

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'employee']) tokens[key] = await h.login(key);
  const users = await h.call('GET', '/access/users', { token: tokens.cfo! });
  targetUserId = (users.body as { items: { id: string }[] }).items[0]!.id;
}, 180_000);

afterAll(async () => { await h?.stop(); });

const typeBody = {
  code: 'NRF', nameEn: 'Narrow role paper', nameAr: 'ورقة الدور الضيق',
  creatorRoles: ['standard_user'], amountRequired: false, minAttachments: 0, enabled: true,
  terminalState: 'APPROVED',
  fields: [{ key: 'note', type: 'text', required: false, labelKey: 'custom.note', labelEn: 'Note', labelAr: 'ملاحظة' }],
  steps: [{ roleCode: 'dept_manager', resolver: 'creator_department_manager', actionKind: 'approve' }],
};

describe('a person without the capability is refused by the server, not only hidden by the screen', () => {
  it('refuses a paper type to a person who may not manage papers', async () => {
    const refused = await h.call('POST', '/admin/document-types', { token: tokens.employee!, body: { ...typeBody, code: 'NRF1' } });
    expect(refused.status).toBe(403);
    const listed = await h.call('GET', '/admin/document-types', { token: tokens.employee! });
    expect(listed.status).toBe(403);
  });

  it('refuses access changes to a person who may not manage access or roles', async () => {
    const granted = await h.call('PUT', `/access/users/${targetUserId}`, {
      token: tokens.employee!, body: { roleCodes: ['administrator'] },
    });
    expect(granted.status).toBe(403);
    const caps = await h.call('PUT', `/access/users/${targetUserId}/capabilities`, {
      token: tokens.employee!, body: { overrides: { 'admin.documentTypes': true } },
    });
    expect(caps.status).toBe(403);
    const removed = await h.call('DELETE', `/access/users/${targetUserId}`, { token: tokens.employee! });
    expect(removed.status).toBe(403);
  });

  it('lets the administrator holding the capability through on the same routes', async () => {
    const made = await h.call('POST', '/admin/document-types', { token: tokens.cfo!, body: typeBody });
    expect(made.status).toBe(201);
    const listed = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
    expect(listed.status).toBe(200);
  });
});
