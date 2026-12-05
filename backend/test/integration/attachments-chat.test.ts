import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2', 'deptmanager', 'accountsadmin', 'cfo']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function draftAndSubmit(): Promise<string> {
  const r = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: {
      typeCode: 'CDV',
      siteId: h.sites.F1,
      summary: 'Attachment test voucher',
      amount: '220.00',
      currency: 'EGP',
      payload: { payee: 'Delta Supplies', paymentMethod: 'cash', purpose: 'Test attachments' },
    },
  });
  expect(r.status).toBe(201);
  const id = (r.body as { id: string }).id;
  const d = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
  const s = await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: d.body.version } });
  expect(s.status).toBe(204);
  return id;
}

async function upload(token: string, docId: string, name: string, content: string, mime = 'text/plain') {
  const boundary = '----flowtestboundary';
  const body = [
    `--${boundary}`,
    `Content-Disposition: form-data; name="file"; filename="${name}"`,
    `Content-Type: ${mime}`,
    '',
    content,
    `--${boundary}--`,
    '',
  ].join('\r\n');
  const res = await h.app.inject({
    method: 'POST',
    url: `/api/v1/documents/${docId}/attachments`,
    headers: { authorization: `Bearer ${token}`, 'content-type': `multipart/form-data; boundary=${boundary}` },
    payload: body,
  });
  return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : null };
}

describe('attachments', () => {
  it('uploads, lists and downloads a file with the original bytes', async () => {
    const id = await draftAndSubmit();
    const up = await upload(tokens.employee!, id, 'receipt.txt', 'hello receipt 123');
    expect(up.status).toBe(201);
    expect(up.body.fileName).toBe('receipt.txt');
    expect(up.body.byteSize).toBeGreaterThan(0);
    const list = await h.call('GET', `/documents/${id}/attachments`, { token: tokens.employee! });
    expect(list.body.items).toHaveLength(1);
    const dl = await h.app.inject({
      method: 'GET',
      url: `/api/v1/attachments/${up.body.id}/download`,
      headers: { authorization: `Bearer ${tokens.employee!}` },
    });
    expect(dl.statusCode).toBe(200);
    expect(dl.body).toBe('hello receipt 123');
    expect(dl.headers['x-content-sha256']).toMatch(/^[0-9a-f]{64}$/);
  });

  it('refuses a file over the size limit instead of silently truncating it', async () => {
    const id = await draftAndSubmit();
    const exact = await upload(tokens.employee!, id, 'exact.bin', 'x'.repeat(10 * 1024 * 1024));
    expect(exact.status).toBe(201);
    expect(exact.body.byteSize).toBe(10 * 1024 * 1024);
    const over = await upload(tokens.employee!, id, 'over.bin', 'x'.repeat(10 * 1024 * 1024 + 1));
    expect(over.status).toBe(422);
  });

  it('denies upload and download to users who cannot open the document', async () => {
    const id = await draftAndSubmit();
    const up = await upload(tokens.employee!, id, 'spec.txt', 'spec');
    expect(up.status).toBe(201);
    const deniedUpload = await upload(tokens.employee2!, id, 'evil.txt', 'nope');
    expect([403, 404]).toContain(deniedUpload.status);
    const deniedDownload = await h.app.inject({
      method: 'GET',
      url: `/api/v1/attachments/${up.body.id}/download`,
      headers: { authorization: `Bearer ${tokens.employee2!}` },
    });
    expect([403, 404]).toContain(deniedDownload.statusCode);
  });

  it('keeps hostile file names out of the storage path and download headers', async () => {
    const id = await draftAndSubmit();
    const names = [
      '../../etc/passwd',
      '..\\..\\windows\\system32\\evil.dll.txt',
      `${'a'.repeat(400)}.txt`,
      'résumé – copy (2).pdf',
      '...',
    ];
    for (const name of names) {
      const up = await upload(tokens.employee!, id, name, `payload for ${name}`);
      expect(up.status, name).toBe(201);
      const segments = String(up.body.storageKey).split('/');
      expect(segments, name).not.toContain('..');
      expect(segments, name).not.toContain('.');
      expect(up.body.storageKey, name).not.toMatch(/[\\]/);
    }
    const list = await h.call('GET', `/documents/${id}/attachments`, { token: tokens.employee! });
    expect(list.body.items).toHaveLength(names.length);
    for (const item of list.body.items as { id: string }[]) {
      const dl = await h.app.inject({
        method: 'GET',
        url: `/api/v1/attachments/${item.id}/download`,
        headers: { authorization: `Bearer ${tokens.employee!}` },
      });
      expect(dl.statusCode).toBe(200);
      const cd = String(dl.headers['content-disposition']);
      expect(cd).not.toMatch(/[\r\n]/);
      expect(cd).toContain("filename*=UTF-8''");
    }
  });
});

describe('document chat', () => {
  it('posts, lists, edits inside the window and hides as moderator', async () => {
    const id = await draftAndSubmit();
    const post = await h.call('POST', `/documents/${id}/messages`, { token: tokens.employee!, body: { body: 'Receipts are on the way' } });
    expect(post.status).toBe(201);
    const reply = await h.call('POST', `/documents/${id}/messages`, { token: tokens.deptmanager!, body: { body: 'Please hurry with them' } });
    expect(reply.status).toBe(201);
    const list = await h.call('GET', `/documents/${id}/messages`, { token: tokens.employee! });
    expect(list.body.items).toHaveLength(2);
    expect(list.body.items[0].authorName).toBe('Hana Employee');

    const edit = await h.call('PATCH', `/messages/${post.body.id}`, { token: tokens.employee!, body: { body: 'Receipts arrive tomorrow' } });
    expect(edit.status).toBe(204);
    const editByOther = await h.call('PATCH', `/messages/${post.body.id}`, { token: tokens.deptmanager!, body: { body: 'not mine' } });
    expect(editByOther.status).toBe(403);

    const hideAsEmployee = await h.call('POST', `/messages/${reply.body.id}/hide`, { token: tokens.employee! });
    expect(hideAsEmployee.status).toBe(403);
    const hide = await h.call('POST', `/messages/${reply.body.id}/hide`, { token: tokens.accountsadmin! });
    expect(hide.status).toBe(204);
    const after = await h.call('GET', `/documents/${id}/messages`, { token: tokens.employee! });
    expect(after.body.items).toHaveLength(1);
  });

  it('links an attachment to a message and rejects foreign attachments', async () => {
    const id = await draftAndSubmit();
    const up = await upload(tokens.employee!, id, 'invoice.txt', 'invoice body');
    const ok = await h.call('POST', `/documents/${id}/messages`, { token: tokens.employee!, body: { body: 'Here is the invoice', attachmentId: up.body.id } });
    expect(ok.status).toBe(201);
    const other = await draftAndSubmit();
    const bad = await h.call('POST', `/documents/${other}/messages`, { token: tokens.employee!, body: { body: 'wrong link', attachmentId: up.body.id } });
    expect(bad.status).toBe(422);
  });

  it('denies chat to users outside the document scope', async () => {
    const id = await draftAndSubmit();
    const r = await h.call('POST', `/documents/${id}/messages`, { token: tokens.employee2!, body: { body: 'can I see this?' } });
    expect([403, 404]).toContain(r.status);
    const l = await h.call('GET', `/documents/${id}/messages`, { token: tokens.employee2! });
    expect([403, 404]).toContain(l.status);
  });
});
