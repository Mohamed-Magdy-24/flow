import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};
let docId = '';
let attId = '';

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'employee', 'employee2', 'deptmanager']) tokens[key] = await h.login(key);
  const r = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Enforcement test', amount: '90.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' } },
  });
  docId = r.body.id;
  attId = (await upload(tokens.employee!, 'a.txt')).body.id;
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function uploadTo(docIdArg: string, token: string, name: string) {
  const b = '----flowb';
  const payload = [`--${b}`, `Content-Disposition: form-data; name="file"; filename="${name}"`, 'Content-Type: text/plain', '', 'hello', `--${b}--`, ''].join('\r\n');
  const res = await h.app.inject({ method: 'POST', url: `/api/v1/documents/${docIdArg}/attachments`, headers: { authorization: `Bearer ${token}`, 'content-type': `multipart/form-data; boundary=${b}` }, payload });
  return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : null };
}
const upload = (token: string, name: string) => uploadTo(docId, token, name);
const download = (token: string) => h.call('GET', `/attachments/${attId}/download`, { token, raw: true });
const setOv = (userKey: string, overrides: unknown[]) => h.call('PUT', `/access/users/${h.ids[userKey]}/capabilities`, { token: tokens.cfo!, body: { overrides } });

describe('enforced capabilities', () => {
  it('files.download: allowed by default, refused by the server once denied, restored when cleared', async () => {
    expect((await download(tokens.employee!)).status).toBe(200);
    expect((await setOv('employee', [{ key: 'files.download', effect: 'deny' }])).status).toBe(204);
    const denied = await download(tokens.employee!);
    expect(denied.status).toBe(403);
    expect((await setOv('employee', [])).status).toBe(204);
    expect((await download(tokens.employee!)).status).toBe(200);
  });

  it('files.upload, documents.exportPdf, chat and DM denies are refused', async () => {
    expect((await setOv('employee', [
      { key: 'files.upload', effect: 'deny' }, { key: 'documents.exportPdf', effect: 'deny' },
      { key: 'communication.chat', effect: 'deny' }, { key: 'communication.dm', effect: 'deny' },
    ])).status).toBe(204);
    expect((await upload(tokens.employee!, 'b.txt')).status).toBe(403);
    expect((await h.call('GET', `/documents/${docId}/pdf`, { token: tokens.employee!, raw: true })).status).toBe(403);
    expect((await h.call('POST', `/documents/${docId}/messages`, { token: tokens.employee!, body: { body: 'hi' } })).status).toBe(403);
    expect((await h.call('POST', '/dm/conversations', { token: tokens.employee!, body: { userId: h.ids.cfo } })).status).toBe(403);
    expect((await setOv('employee', [])).status).toBe(204);
  });

  it('reports.export: the export flag is refused when denied, plain listing still works', async () => {
    expect((await h.call('GET', '/documents?export=1', { token: tokens.employee! })).status).toBe(200);
    expect((await setOv('employee', [{ key: 'reports.export', effect: 'deny' }])).status).toBe(204);
    expect((await h.call('GET', '/documents?export=1', { token: tokens.employee! })).status).toBe(403);
    expect((await h.call('GET', '/documents', { token: tokens.employee! })).status).toBe(200);
    expect((await setOv('employee', [])).status).toBe(204);
  });

  it('visibility.otherFactories: an allow lets a factory-bound account see the other factory', async () => {
    const before = await h.call('GET', '/sites', { token: tokens.employee! });
    expect(before.body.items.length).toBe(1);
    expect((await setOv('employee', [{ key: 'visibility.otherFactories', effect: 'allow' }])).status).toBe(204);
    const after = await h.call('GET', '/sites', { token: tokens.employee! });
    expect(after.body.items.length).toBeGreaterThan(1);
    expect((await setOv('employee', [])).status).toBe(204);
  });
});

const submit = async (id: string, as: string) => {
  const d = await h.call('GET', `/documents/${id}`, { token: tokens[as]! });
  return h.call('POST', `/documents/${id}/submit`, { token: tokens[as]!, body: { version: d.body.version } });
};
const visibleIds = async (as: string): Promise<string[]> => (await h.call('GET', '/documents?scope=visible', { token: tokens[as]! })).body.items.map((x: { id: string }) => x.id);
const createCdv = async (as: string, siteId: string, summary: string) => {
  const r = await h.call('POST', '/documents', {
    token: tokens[as]!,
    body: { typeCode: 'CDV', siteId, summary, amount: '10.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' } },
  });
  return r.body.id as string;
};

describe('factory-scoped overrides', () => {
  it('files.download denied in one factory only blocks downloads there', async () => {
    // Give the employee access to both factories so the contrast is visible.
    expect((await h.call('PUT', `/access/users/${h.ids.employee}`, { token: tokens.cfo!, body: { typeCodes: ['CDV'], siteIds: [h.sites.F1, h.sites.F2] } })).status).toBe(204);
    try {
      const f1Doc = await createCdv('employee', h.sites.F1, 'Scoped deny F1');
      const f2Doc = await createCdv('employee', h.sites.F2, 'Scoped deny F2');
      const f1Att = (await uploadTo(f1Doc, tokens.employee!, 'f1.txt')).body.id;
      const f2Att = (await uploadTo(f2Doc, tokens.employee!, 'f2.txt')).body.id;
      const dl = (att: string) => h.call('GET', `/attachments/${att}/download`, { token: tokens.employee!, raw: true });
      expect((await dl(f1Att)).status).toBe(200);
      expect((await dl(f2Att)).status).toBe(200);
      expect((await setOv('employee', [{ key: 'files.download', effect: 'deny', siteId: h.sites.F1 }])).status).toBe(204);
      expect((await dl(f1Att)).status).toBe(403);
      expect((await dl(f2Att)).status).toBe(200);
      expect((await setOv('employee', [])).status).toBe(204);
      expect((await dl(f1Att)).status).toBe(200);
    } finally {
      await setOv('employee', []);
      // Restore the employee's original single-factory access.
      await h.call('PUT', `/access/users/${h.ids.employee}`, { token: tokens.cfo!, body: { typeCodes: ['CDV'], siteIds: [h.sites.F1] } });
    }
  });

  it('a factory-scoped visibility allow opens exactly that factory\u2019s documents', async () => {
    const f2Doc = await createCdv('employee2', h.sites.F2, 'Scoped visibility F2');
    expect((await submit(f2Doc, 'employee2')).status).toBe(204);
    // A department manager who raises a paper their own stage holds can no longer send it - nobody may
    // approve a paper they raised - so this stage is given a second holder. The paper still has to be
    // invisible to the employee until the allow below, which is what this test is about.
    const cdvStage = (await h.call('GET', '/rules/stages', { token: tokens.cfo! })).body.items.find((s: { typeCodes: string[] }) => s.typeCodes.includes('CDV'));
    const grant = await h.call('POST', '/rules', {
      token: tokens.cfo!,
      body: { subject: { kind: 'person', userId: h.ids.accountant }, action: 'documents.approve', resource: { kind: 'step', stepId: cdvStage.id }, effect: 'allow' },
    });
    expect(grant.status, JSON.stringify(grant.body)).toBe(201);
    const f1Doc = await createCdv('deptmanager', h.sites.F1, 'Scoped visibility F1');
    expect((await submit(f1Doc, 'deptmanager')).status).toBe(204);
    await h.call('DELETE', `/rules/${grant.body.id}`, { token: tokens.cfo! });
    expect(await visibleIds('employee')).not.toContain(f2Doc);
    expect(await visibleIds('employee')).not.toContain(f1Doc);
    expect((await setOv('employee', [{ key: 'visibility.otherFactories', effect: 'allow', siteId: h.sites.F2 }])).status).toBe(204);
    const scoped = await visibleIds('employee');
    expect(scoped).toContain(f2Doc);
    expect(scoped).not.toContain(f1Doc); // own factory is not widened
    expect((await setOv('employee', [{ key: 'visibility.otherFactories', effect: 'allow' }])).status).toBe(204);
    const global = await visibleIds('employee');
    expect(global).toContain(f2Doc);
    expect(global).toContain(f1Doc);
    expect((await setOv('employee', [])).status).toBe(204);
  });
});

describe('DM scope through the capability layer', () => {
  const openDm = (as: string, target: string) => h.call('POST', '/dm/conversations', { token: tokens[as]!, body: { userId: h.ids[target] } });

  it('denying communication.dmAnyone reduces a manager to messaging managers only', async () => {
    expect((await openDm('deptmanager', 'cfo')).status).toBe(201);
    expect((await setOv('deptmanager', [{ key: 'communication.dmAnyone', effect: 'deny' }])).status).toBe(204);
    const shared = await h.call('POST', '/dm/conversations', { token: tokens.deptmanager!, body: { userId: h.ids.employee } });
    expect(shared.status).toBe(403); // same factory, but the target is not a manager
    expect((await openDm('deptmanager', 'gm')).status).toBe(201); // managers stay reachable
    expect((await setOv('deptmanager', [])).status).toBe(204);
    expect((await openDm('deptmanager', 'employee')).status).toBe(201);
  });

  it('allowing communication.dmAnyone and communication.dmCrossSite opens the same rules for a standard user', async () => {
    expect((await openDm('employee', 'employee2')).status).toBe(403); // no shared factory
    expect((await setOv('employee', [{ key: 'communication.dmAnyone', effect: 'allow' }])).status).toBe(204);
    expect((await openDm('employee', 'employee2')).status).toBe(403); // still no shared factory
    expect((await setOv('employee', [{ key: 'communication.dmAnyone', effect: 'allow' }, { key: 'communication.dmCrossSite', effect: 'allow' }])).status).toBe(204);
    expect((await openDm('employee', 'employee2')).status).toBe(201);
    expect((await setOv('employee', [])).status).toBe(204);
  });
});

describe('newly enforced: documents.create, documents.approve, visibility.pipeline', () => {
  it('documents.create: allowed by default, a deny blocks new drafts, clearing restores', async () => {
    const mk = () => h.call('POST', '/documents', { token: tokens.employee!, body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Create gate', amount: '10.00', currency: 'EGP', payload: { payee: 'X', paymentMethod: 'cash', purpose: 'Gate' } } });
    expect((await mk()).status).toBe(201);
    expect((await setOv('employee', [{ key: 'documents.create', effect: 'deny' }])).status).toBe(204);
    expect((await mk()).status).toBe(403);
    expect((await setOv('employee', [])).status).toBe(204);
    expect((await mk()).status).toBe(201);
  });

  it('visibility.pipeline: the approval queue shows by default, a deny hides it, document pages still open', async () => {
    expect((await h.call('GET', '/inbox', { token: tokens.deptmanager! })).status).toBe(200);
    expect((await setOv('deptmanager', [{ key: 'visibility.pipeline', effect: 'deny' }])).status).toBe(204);
    expect((await h.call('GET', '/inbox', { token: tokens.deptmanager! })).status).toBe(403);
    expect((await h.call('GET', '/documents', { token: tokens.deptmanager! })).status).toBe(200);
    expect((await setOv('deptmanager', [])).status).toBe(204);
    expect((await h.call('GET', '/inbox', { token: tokens.deptmanager! })).status).toBe(200);
  });

  it('documents.approve: a deny blocks acting on a step the role holds, clearing restores', async () => {
    const r = await h.call('POST', '/documents', { token: tokens.employee!, body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Approve gate', amount: '20.00', currency: 'EGP', payload: { payee: 'Y', paymentMethod: 'cash', purpose: 'Gate' } } });
    expect(r.status).toBe(201);
    const id = r.body.id as string;
    const d0 = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect((await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: d0.body.version } })).status).toBe(204);
    const act = async () => {
      const d = await h.call('GET', `/documents/${id}`, { token: tokens.deptmanager! });
      return h.call('POST', `/documents/${id}/approve`, { token: tokens.deptmanager!, body: { version: d.body.version } });
    };
    expect((await setOv('deptmanager', [{ key: 'documents.approve', effect: 'deny' }])).status).toBe(204);
    expect((await act()).status).toBe(403);
    expect((await setOv('deptmanager', [])).status).toBe(204);
    expect((await act()).status).toBe(204);
  });
});
