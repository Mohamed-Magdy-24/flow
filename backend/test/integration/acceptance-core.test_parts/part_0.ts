import { afterAll, beforeAll } from 'vitest';
import { startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const tokens: Record<string, string> = {};

beforeAll(async () => {
  h.value = await startHarness();
  for (const key of ['employee', 'employee2', 'deptmanager', 'factorymanager', 'accountsadmin', 'accountsmanager', 'cfo', 'gm']) {
    tokens[key] = await h.value.login(key);
  }
}, 180_000);

afterAll(async () => {
  await h.value?.stop();
});

export const act = async (id: string, as: string, action: string, body: Record<string, unknown> = {}) => {
  const d = await h.value.call('GET', `/documents/${id}`, { token: tokens[as]! });
  return h.value.call('POST', `/documents/${id}/${action}`, { token: tokens[as]!, body: { version: d.body.version, ...body } });
};

export async function upload(token: string, docId: string, name: string, slot?: string) {
  const boundary = '----flowacceptance';
  const body = [
    `--${boundary}`,
    `Content-Disposition: form-data; name="file"; filename="${name}"`,
    'Content-Type: text/plain',
    '',
    `contents of ${name}`,
    `--${boundary}--`,
    '',
  ].join('\r\n');
  const res = await h.value.app.inject({
    method: 'POST',
    url: `/api/v1/documents/${docId}/attachments${slot ? `?slot=${slot}` : ''}`,
    headers: { authorization: `Bearer ${token}`, 'content-type': `multipart/form-data; boundary=${boundary}` },
    payload: body,
  });
  return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : null };
}
