import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};
/** A real PNG header plus filler: the server checks the bytes match the declared type. */
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 7)]);
const PNG2 = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(48, 3)]);
const SIGNATURE = { mime: 'image/png', data: PNG.toString('base64') };
const SIGNATURE2 = { mime: 'image/png', data: PNG2.toString('base64') };

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'employee', 'deptmanager', 'factorymanager', 'accountant']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const stepOf = (roleCode: string) => ({
  roleCode,
  resolver: roleCode === 'dept_manager' ? 'creator_department_manager' : roleCode === 'factory_manager' ? 'creator_factory_manager' : 'fixed_role',
  actionKind: 'approve',
});

async function createType(code: string, requiresSignature: boolean): Promise<void> {
  const r = await h.call('POST', '/admin/document-types', {
    token: tokens.cfo!,
    body: {
      code,
      nameEn: `${code} signature type`,
      nameAr: `نوع ${code}`,
      creatorRoles: ['standard_user'],
      amountRequired: false,
      minAttachments: 0,
      enabled: true,
      terminalState: 'APPROVED',
      requiresSignature,
      fields: [{ key: 'note', type: 'text', required: true, labelKey: 'custom.note', labelEn: 'Note', labelAr: 'ملاحظة' }],
      steps: [stepOf('dept_manager'), stepOf('factory_manager')],
    },
  });
  expect(r.status).toBe(201);
  const me = await h.call('GET', '/me', { token: tokens.employee! });
  const types = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
  const granted = await h.call('PUT', `/access/users/${me.body.id}`, {
    token: tokens.cfo!,
    body: { typeCodes: types.body.items.map((x: { code: string }) => x.code), siteIds: [h.sites.F1] },
  });
  expect(granted.status).toBe(204);
}

async function submitted(code: string): Promise<string> {
  const d = await h.call('POST', '/documents', { token: tokens.employee!, body: { typeCode: code, siteId: h.sites.F1, summary: 'Signature check', payload: { note: 'x' } } });
  expect(d.status).toBe(201);
  expect((await h.call('POST', `/documents/${d.body.id}/submit`, { token: tokens.employee!, body: { version: d.body.version } })).status).toBe(204);
  return d.body.id as string;
}

const versionOf = async (id: string): Promise<number> => (await h.call('GET', `/documents/${id}`, { token: tokens.cfo! })).body.version as number;
const act = async (id: string, as: string, body: Record<string, unknown> = {}) =>
  h.call('POST', `/documents/${id}/approve`, { token: tokens[as]!, body: { version: await versionOf(id), ...body } });
const detailAs = async (id: string, as: string) => (await h.call('GET', `/documents/${id}`, { token: tokens[as]! })).body;
const setSignature = (as: string, body: unknown) => h.call('PUT', '/me/signature', { token: tokens[as]!, body });
const imageAs = (as: string) => h.app.inject({ method: 'GET', url: '/api/v1/me/signature', headers: { authorization: `Bearer ${tokens[as]!}` } });

describe('one signature per manager, set once', () => {
  it('stores the account’s signature, serves it back to that account alone, and replaces it', async () => {
    expect((await setSignature('deptmanager', SIGNATURE)).status).toBe(204);

    const mine = await imageAs('deptmanager');
    expect(mine.statusCode).toBe(200);
    expect(String(mine.headers['content-type'])).toContain('image/png');
    expect(Buffer.compare(mine.rawPayload, PNG)).toBe(0);

    // Another account has no signature of its own, and cannot read the one that is not its own.
    expect((await imageAs('employee')).statusCode).toBe(404);

    expect((await setSignature('deptmanager', SIGNATURE2)).status).toBe(204);
    const replaced = await imageAs('deptmanager');
    expect(Buffer.compare(replaced.rawPayload, PNG2)).toBe(0);
  });

  it('refuses a picture that is not a PNG or JPEG, and one that lies about its type', async () => {
    expect((await setSignature('employee', { mime: 'image/gif', data: 'R0lGOD' })).status).toBe(422);
    const jpegHeaderOnPngBytes = { mime: 'image/jpeg', data: PNG.toString('base64') };
    expect((await setSignature('employee', jpegHeaderOnPngBytes)).status).toBe(422);
    expect((await imageAs('employee')).statusCode).toBe(404);
  });

  it('removes the signature when the holder asks, and reports none afterwards', async () => {
    expect((await setSignature('accountant', SIGNATURE)).status).toBe(204);
    expect((await h.call('DELETE', '/me/signature', { token: tokens.accountant! })).status).toBe(204);
    expect((await imageAs('accountant')).statusCode).toBe(404);
    expect((await h.call('DELETE', '/me/signature', { token: tokens.accountant! })).status).toBe(404);
  });
});

describe('an approval carries the approver’s own signature', () => {
  it('applies the stored signature with no signature in the request, and stamps who signed', async () => {
    await createType('SIGP', true);
    const id = await submitted('SIGP');
    expect((await detailAs(id, 'deptmanager')).signatureOnFile).toBe(true);

    expect((await act(id, 'deptmanager')).status).toBe(204);

    const detail = await detailAs(id, 'employee');
    const first = detail.steps.find((s: { step_no: number }) => s.step_no === 1);
    expect(first.signed).toBe(true);
    expect(first.signer_name).toBe('Dina Department Manager');
    expect(first.signer_public_id).toMatch(/^FL-\d+$/);
    expect(first.signer_role_code).toBe('dept_manager');

    const image = await h.app.inject({ method: 'GET', url: `/api/v1/documents/${id}/signatures/1`, headers: { authorization: `Bearer ${tokens.employee!}` } });
    expect(image.statusCode).toBe(200);
    // The document keeps the signature it was signed with, not the one the account holds now.
    expect(Buffer.compare(image.rawPayload, PNG2)).toBe(0);
  });

  it('still refuses a stage that needs a signature when the approver has none, and accepts one drawn in the request', async () => {
    await createType('SIGQ', true);
    const id = await submitted('SIGQ');
    const approver = await detailAs(id, 'factorymanager');
    expect(approver.signatureOnFile).toBe(false);

    expect((await act(id, 'deptmanager')).status).toBe(204);
    const refused = await act(id, 'factorymanager');
    expect(refused.status).toBe(422);
    expect(refused.body.error.fields?.signature).toBe('required');

    expect((await act(id, 'factorymanager', { signature: SIGNATURE })).status).toBe(204);
    const signed = (await detailAs(id, 'employee')).steps.find((s: { step_no: number }) => s.step_no === 2);
    expect(signed.signed).toBe(true);
    expect(signed.signer_name).toBe('Fadi Factory Manager');
  });

  it('applies the stored signature on a stage that does not require one, so every approval is signed', async () => {
    await createType('SIGR', false);
    const id = await submitted('SIGR');
    expect((await act(id, 'deptmanager')).status).toBe(204);
    const detail = await detailAs(id, 'employee');
    expect(detail.signatureRequired).toBe(false);
    expect(detail.steps.find((s: { step_no: number }) => s.step_no === 1).signed).toBe(true);
  });

  it('keeps the earlier signature on the paper after the account replaces its own', async () => {
    await createType('SIGS', true);
    const id = await submitted('SIGS');
    expect((await act(id, 'deptmanager')).status).toBe(204);
    const firstImage = await h.app.inject({ method: 'GET', url: `/api/v1/documents/${id}/signatures/1`, headers: { authorization: `Bearer ${tokens.cfo!}` } });
    expect(Buffer.compare(firstImage.rawPayload, PNG2)).toBe(0);

    expect((await setSignature('deptmanager', SIGNATURE)).status).toBe(204);
    const second = await h.app.inject({ method: 'GET', url: `/api/v1/documents/${id}/signatures/1`, headers: { authorization: `Bearer ${tokens.cfo!}` } });
    expect(Buffer.compare(second.rawPayload, PNG2)).toBe(0);
    // Put the account's own picture back for the tests that follow.
    expect((await setSignature('deptmanager', SIGNATURE2)).status).toBe(204);
  });
});
