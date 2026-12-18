import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};
/** Two different real PNGs, as the client's extraction would send them. */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAEElEQVR4nGNgYGD4j4ZRBQB7pgf5fzpslgAAAABJRU5ErkJggg==', 'base64');
const PNG2 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAEUlEQVR4nGMQ0aj4j4wZ0AUA2vYNmSnd2VUAAAAASUVORK5CYII=', 'base64');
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

describe('several signatures per account, exactly one active', () => {
  const listAs = async (as: string) => (await h.call('GET', '/me/signatures', { token: tokens[as]! })).body.items as {
    id: string; label: string; mime: string; sizeBytes: number; isActive: boolean;
  }[];
  const createAs = (as: string, body: Record<string, unknown>) =>
    h.call('POST', '/me/signatures', { token: tokens[as]!, body });

  it('keeps labelled signatures, activates one at a time, and /me/signature is the active one', async () => {
    const formal = await createAs('accountant', { label: 'Formal', ...SIGNATURE });
    expect(formal.status).toBe(201);
    expect(formal.body.isActive).toBe(true);
    const quick = await createAs('accountant', { label: 'Quick', ...SIGNATURE2 });
    expect(quick.status).toBe(201);
    expect(quick.body.isActive).toBe(false);

    // Labels name the signatures on one account, so a second "formal" is a conflict,
    // and only the extracted PNG is stored: a JPEG, or a PNG header with filler, is refused.
    expect((await createAs('accountant', { label: 'formal', ...SIGNATURE })).status).toBe(409);
    const jpeg = { mime: 'image/jpeg', data: '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAACAAQDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigD//2Q==' };
    expect((await createAs('accountant', { label: 'Photo', ...jpeg })).status).toBe(422);
    const filler = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 7)]);
    expect((await createAs('accountant', { label: 'Fake', mime: 'image/png', data: filler.toString('base64') })).status).toBe(422);
    expect(await listAs('accountant')).toHaveLength(2);

    // The active one is what the singular route serves.
    expect(Buffer.compare((await imageAs('accountant')).rawPayload, PNG)).toBe(0);
    const activated = await h.call('POST', `/me/signatures/${quick.body.id}/activate`, { token: tokens.accountant! });
    expect(activated.status).toBe(200);
    expect(activated.body.isActive).toBe(true);
    const listed = await listAs('accountant');
    expect(listed.filter((s) => s.isActive)).toHaveLength(1);
    expect(listed[0]!.label).toBe('Quick');
    expect(Buffer.compare((await imageAs('accountant')).rawPayload, PNG2)).toBe(0);

    // Rename in place; the picture is the account's own to preview.
    const renamed = await h.call('PATCH', `/me/signatures/${quick.body.id}`, { token: tokens.accountant!, body: { label: 'Fast' } });
    expect(renamed.status).toBe(200);
    expect(renamed.body.label).toBe('Fast');
    const preview = await h.app.inject({
      method: 'GET',
      url: `/api/v1/me/signatures/${formal.body.id}/image`,
      headers: { authorization: `Bearer ${tokens.accountant!}` },
    });
    expect(preview.statusCode).toBe(200);
    expect(Buffer.compare(preview.rawPayload, PNG)).toBe(0);

    // Another account cannot read, rename, activate or remove them: each answers 404,
    // exactly like an id that does not exist, and its own list stays empty.
    expect(await listAs('employee')).toEqual([]);
    const asEmployee = (method: string, url: string, body?: unknown) => h.call(method, url, { token: tokens.employee!, body });
    expect((await asEmployee('GET', `/me/signatures/${formal.body.id}/image`)).status).toBe(404);
    expect((await asEmployee('PATCH', `/me/signatures/${formal.body.id}`, { label: 'Mine now' })).status).toBe(404);
    expect((await asEmployee('POST', `/me/signatures/${formal.body.id}/activate`)).status).toBe(404);
    expect((await asEmployee('DELETE', `/me/signatures/${formal.body.id}`)).status).toBe(404);
    expect(await listAs('accountant')).toHaveLength(2);

    // Removing the active one promotes the one that remains.
    expect((await h.call('DELETE', `/me/signatures/${quick.body.id}`, { token: tokens.accountant! })).status).toBe(204);
    const afterRemove = await listAs('accountant');
    expect(afterRemove).toHaveLength(1);
    expect(afterRemove[0]).toMatchObject({ label: 'Formal', isActive: true });
    expect(Buffer.compare((await imageAs('accountant')).rawPayload, PNG)).toBe(0);

    // The singular PUT replaces the active picture in place, under its label.
    expect((await setSignature('accountant', SIGNATURE2)).status).toBe(204);
    expect(await listAs('accountant')).toHaveLength(1);
    expect(Buffer.compare((await imageAs('accountant')).rawPayload, PNG2)).toBe(0);
    expect((await h.call('DELETE', '/me/signature', { token: tokens.accountant! })).status).toBe(204);
    expect(await listAs('accountant')).toEqual([]);
    expect((await imageAs('accountant')).statusCode).toBe(404);

    // Every change above is in the audit log under the account that made it.
    const me = await h.call('GET', '/me', { token: tokens.accountant! });
    const audit = await h.pool.query(
      `SELECT action FROM audit_log WHERE actor_id = $1 AND action LIKE '%signature%' ORDER BY seq`,
      [me.body.id],
    );
    const actions = audit.rows.map((r: { action: string }) => r.action);
    expect(actions).toContain('create_signature');
    expect(actions).toContain('activate_signature');
    expect(actions).toContain('update_signature');
    expect(actions).toContain('remove_signature');
    expect(actions).toContain('replace_signature');
  });

  it('labels unnamed signatures in sequence and activates the first', async () => {
    const first = await createAs('employee', { ...SIGNATURE });
    expect(first.status).toBe(201);
    expect(first.body).toMatchObject({ label: 'Signature', isActive: true });
    const second = await createAs('employee', { ...SIGNATURE2 });
    expect(second.body).toMatchObject({ label: 'Signature 2', isActive: false });
    expect((await h.call('DELETE', `/me/signatures/${first.body.id}`, { token: tokens.employee! })).status).toBe(204);
    expect((await h.call('DELETE', `/me/signatures/${second.body.id}`, { token: tokens.employee! })).status).toBe(204);
    expect(await listAs('employee')).toEqual([]);
  });

  it('an approval carries the active signature, and bulk approval blocks with none active', async () => {
    await createType('SIGM', true);
    const id = await submitted('SIGM');
    expect((await act(id, 'deptmanager')).status).toBe(204);

    // The factory manager keeps two; the second is activated at creation.
    expect((await createAs('factorymanager', { label: 'One', ...SIGNATURE })).status).toBe(201);
    const two = await createAs('factorymanager', { label: 'Two', activate: true, ...SIGNATURE2 });
    expect(two.body.isActive).toBe(true);
    expect((await act(id, 'factorymanager')).status).toBe(204);
    const image = await h.app.inject({
      method: 'GET',
      url: `/api/v1/documents/${id}/signatures/2`,
      headers: { authorization: `Bearer ${tokens.employee!}` },
    });
    expect(image.statusCode).toBe(200);
    expect(Buffer.compare(image.rawPayload, PNG2)).toBe(0);

    // With every signature removed there is no active one: single and bulk
    // approvals of a signature stage both refuse, and the paper does not move.
    for (const sig of await listAs('factorymanager')) {
      expect((await h.call('DELETE', `/me/signatures/${sig.id}`, { token: tokens.factorymanager! })).status).toBe(204);
    }
    expect(await listAs('factorymanager')).toEqual([]);
    await createType('SIGN', true);
    const blocked = await submitted('SIGN');
    expect((await act(blocked, 'deptmanager')).status).toBe(204);
    const version = await versionOf(blocked);
    const bulk = await h.call('POST', '/documents/bulk-approve', {
      token: tokens.factorymanager!,
      body: { items: [{ id: blocked, version }] },
    });
    expect(bulk.status).toBe(422);
    expect(bulk.body.results[0]).toMatchObject({ ok: false, reason: 'required' });
    expect((await detailAs(blocked, 'employee')).status).toBe('IN_REVIEW');
    expect((await act(blocked, 'factorymanager')).status).toBe(422);

    // One active signature again, and the same bulk approval goes through signed.
    expect((await createAs('factorymanager', { label: 'Back', ...SIGNATURE })).status).toBe(201);
    const bulkOk = await h.call('POST', '/documents/bulk-approve', {
      token: tokens.factorymanager!,
      body: { items: [{ id: blocked, version: await versionOf(blocked) }] },
    });
    expect(bulkOk.status).toBe(200);
    expect(bulkOk.body.results[0]).toMatchObject({ ok: true });
    const signed = (await detailAs(blocked, 'employee')).steps.find((s: { step_no: number }) => s.step_no === 2);
    expect(signed.signed).toBe(true);
  });
});
