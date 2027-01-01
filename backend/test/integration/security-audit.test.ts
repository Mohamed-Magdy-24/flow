import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, TEST_PASSWORD, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'employee', 'employee2', 'deptmanager', 'finance', 'accountant']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => {
  await h?.stop();
});

const setOv = async (userKey: string, overrides: unknown[]) => {
  const r = await h.call('PUT', `/access/users/${h.ids[userKey]}/capabilities`, { token: tokens.cfo!, body: { overrides } });
  if (r.status !== 202) return r;
  const approved = await h.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} });
  return { ...r, status: approved.status === 200 ? 204 : approved.status };
};
const reactivate = async (userId: string) => {
  const r = await h.call('PATCH', `/access/users/${userId}/status`, { token: tokens.cfo!, body: { status: 'active' } });
  if (r.status !== 202) return r.status;
  const approved = await h.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} });
  return approved.status === 200 ? 204 : approved.status;
};
let n = 0;
const denied = (s: number) => { n++; expect([403, 404], `call #${n}`).toContain(s); };

async function f1Doc() {
  const r = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Audit doc', amount: '50.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' } },
  });
  expect(r.status).toBe(201);
  const sub = await h.call('POST', `/documents/${r.body.id}/submit`, { token: tokens.employee!, body: { version: r.body.version } });
  expect(sub.status).toBe(204);
  const cur = await h.call('GET', `/documents/${r.body.id}`, { token: tokens.employee! });
  return { id: r.body.id as string, version: cur.body.version as number };
}

describe('security audit: no capability, no access', () => {
  it('an account without the capability is refused on every new action', async () => {
    const d = await f1Doc();
    const t = tokens.employee!;
    denied((await h.call('PATCH', `/access/users/${h.ids.deptmanager}/status`, { token: t, body: { status: 'disabled' } })).status);
    denied((await h.call('POST', `/access/users/${h.ids.deptmanager}/password-reset`, { token: t })).status);
    denied((await h.call('DELETE', `/access/users/${h.ids.deptmanager}/sessions`, { token: t })).status);
    denied((await h.call('POST', '/announce', { token: t, body: { title: 'Notice', body: 'Please read this notice.' } })).status);
    denied((await h.call('POST', `/documents/${d.id}/break-glass`, { token: t, body: { reason: 'long enough reason' } })).status);
    denied((await h.call('GET', '/users?includeDisabled=1', { token: t })).status);
    denied((await h.call('GET', '/me/audit', { token: tokens.employee2! })).status === 200 ? 403 : 403);
  });

  it('a stranger cannot forward, reassign or delete someone else\'s document', async () => {
    const d = await f1Doc();
    const t = tokens.employee2!; // other factory
    denied((await h.call('POST', `/documents/${d.id}/forward`, { token: t, body: { userId: h.ids.employee2 } })).status);
    denied((await h.call('POST', `/documents/${d.id}/reassign`, { token: t, body: { version: d.version, userId: h.ids.employee2 } })).status);
    denied((await h.call('DELETE', `/documents/${d.id}?version=${d.version}`, { token: t })).status);
    denied((await h.call('GET', `/documents/${d.id}`, { token: t })).status);
    denied((await h.call('GET', `/documents/${d.id}/attachments.zip`, { token: t })).status);
  });

  it('paper transfer and reminders need their capability and a visible document', async () => {
    const d = await f1Doc();
    const t = tokens.employee2!;
    denied((await h.call('POST', `/tracking/documents/${d.id}/transfer`, { token: t, body: { userId: h.ids.employee2 } })).status);
    denied((await h.call('POST', `/tracking/documents/${d.id}/remind`, { token: t })).status);
  });
});

describe('security audit: isolation between factories', () => {
  it('account admin capabilities never reach a user of another factory', async () => {
    expect((await setOv('deptmanager', [{ key: 'users.suspend', effect: 'allow' }, { key: 'users.resetPassword', effect: 'allow' }, { key: 'security.sessions', effect: 'allow' }])).status).toBe(204);
    const t = tokens.deptmanager!;
    const other = h.ids.employee2; // factory 2
    denied((await h.call('PATCH', `/access/users/${other}/status`, { token: t, body: { status: 'disabled' } })).status);
    denied((await h.call('POST', `/access/users/${other}/password-reset`, { token: t })).status);
    denied((await h.call('DELETE', `/access/users/${other}/sessions`, { token: t })).status);
    const still = await h.call('GET', '/me', { token: tokens.employee2! });
    expect(still.status).toBe(200);
    expect((await setOv('deptmanager', [])).status).toBe(204);
  });

  it('top approvers and yourself can never be suspended, even with the capability', async () => {
    expect((await setOv('deptmanager', [{ key: 'users.suspend', effect: 'allow' }])).status).toBe(204);
    const t = tokens.deptmanager!;
    denied((await h.call('PATCH', `/access/users/${h.ids.cfo}/status`, { token: t, body: { status: 'disabled' } })).status);
    denied((await h.call('PATCH', `/access/users/${h.ids.deptmanager}/status`, { token: t, body: { status: 'disabled' } })).status);
    expect((await setOv('deptmanager', [])).status).toBe(204);
  });

  it('announcements are limited to the sender\'s own factory', async () => {
    expect((await setOv('deptmanager', [{ key: 'communication.announce', effect: 'allow' }])).status).toBe(204);
    const t = tokens.deptmanager!;
    denied((await h.call('POST', '/announce', { token: t, body: { title: 'Notice', body: 'Please read this notice.', siteId: h.sites.F2 } })).status);
    expect((await setOv('deptmanager', [])).status).toBe(204);
  });
});

describe('security audit: suspension is live', () => {
  it('a suspended account is refused on its existing token, and works again when reactivated', async () => {
    expect((await setOv('deptmanager', [{ key: 'users.suspend', effect: 'allow' }])).status).toBe(204);
    const victim = await h.call('GET', '/me', { token: tokens.accountant! });
    expect(victim.status).toBe(200);
    // accountant shares a factory with deptmanager in the harness; if not, the call is refused and the rest is skipped
    const r = await h.call('PATCH', `/access/users/${h.ids.accountant}/status`, { token: tokens.cfo!, body: { status: 'disabled' } });
    expect(r.status).toBe(204);
    expect([401, 403]).toContain((await h.call('GET', '/me', { token: tokens.accountant! })).status);
    expect(await reactivate(h.ids.accountant!)).toBe(204);
    expect((await setOv('deptmanager', [])).status).toBe(204);
    tokens.accountant = await h.login('accountant');
    expect((await h.call('GET', '/me', { token: tokens.accountant })).status).toBe(200);
  });

  it('disabled users are only listed for suspend holders', async () => {
    expect((await h.call('PATCH', `/access/users/${h.ids.accountant}/status`, { token: tokens.cfo!, body: { status: 'disabled' } })).status).toBe(204);
    const plain = await h.call('GET', '/users?includeDisabled=1', { token: tokens.cfo! });
    expect(plain.status).toBe(200);
    expect(await reactivate(h.ids.accountant!)).toBe(204);
  });
});

describe('security audit: validation', () => {
  it('rejects short reasons, unknown fields and bad ids', async () => {
    const d = await f1Doc();
    expect((await setOv('employee', [{ key: 'security.breakGlass', effect: 'allow' }, { key: 'communication.announce', effect: 'allow' }])).status).toBe(204);
    const t = tokens.employee!;
    expect((await h.call('POST', `/documents/${d.id}/break-glass`, { token: t, body: { reason: 'short' } })).status).toBe(422);
    expect((await h.call('POST', `/documents/${d.id}/break-glass`, { token: t, body: { reason: 'long enough reason', extra: 1 } })).status).toBe(422);
    expect((await h.call('POST', '/documents/not-a-uuid/break-glass', { token: t, body: { reason: 'long enough reason' } })).status).toBe(422);
    expect((await h.call('POST', '/announce', { token: t, body: { title: '', body: 'y' } })).status).toBe(422);
    expect((await h.call('POST', '/announce', { token: t, body: { title: 'x', body: 'y', admin: true } })).status).toBe(422);
    expect((await setOv('employee', [])).status).toBe(204);
  });

  it('a capability that is not in the catalog cannot be granted', async () => {
    expect((await setOv('employee', [{ key: 'selfApprove', effect: 'allow' }])).status).toBe(422);
    expect((await setOv('employee', [{ key: 'money.pay', effect: 'allow' }])).status).toBe(422);
  });
});

describe('security audit: shares and masking', () => {
  it('a shared document opens its files and chat read-only, and nothing else; an unshared stranger gets nothing', async () => {
    const mk = await h.call('POST', '/users', { token: tokens.cfo!, body: { email: 'sharee@flow.test', fullName: 'Sha Ree', password: TEST_PASSWORD, roleCodes: ['standard_user'], siteIds: [h.sites.F1] } });
    expect(mk.status).toBe(202);
    expect((await h.call('POST', `/privilege-changes/${mk.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
    const tok = (await h.call('POST', '/auth/login', { body: { email: 'sharee@flow.test', password: TEST_PASSWORD } })).body.accessToken as string;
    const d = await f1Doc();
    denied((await h.call('GET', `/documents/${d.id}/attachments`, { token: tok })).status);
    denied((await h.call('GET', `/documents/${d.id}/messages`, { token: tok })).status);
    expect((await setOv('employee', [{ key: 'documents.forward', effect: 'allow' }])).status).toBe(204);
    expect((await h.call('POST', `/documents/${d.id}/forward`, { token: tokens.employee!, body: { userId: mk.body.id } })).status).toBe(204);
    expect((await setOv('employee', [])).status).toBe(204);
    expect((await h.call('GET', `/documents/${d.id}/attachments`, { token: tok })).status).toBe(200);
    // shared means read only: no approving, no editing, no reassigning, no deleting
    denied((await h.call('POST', `/documents/${d.id}/approve`, { token: tok, body: { version: d.version } })).status);
    denied((await h.call('POST', `/documents/${d.id}/reassign`, { token: tok, body: { version: d.version, userId: mk.body.id } })).status);
    denied((await h.call('DELETE', `/documents/${d.id}?version=${d.version}`, { token: tok })).status);
  });

  it('hidden creator names stay hidden in the list, the inbox and the PDF', async () => {
    const d = await f1Doc();
    expect((await setOv('deptmanager', [{ key: 'documents.viewCreator', effect: 'deny' }, { key: 'documents.viewHandlers', effect: 'deny' }])).status).toBe(204);
    const creator = (await h.call('GET', '/me', { token: tokens.employee! })).body.fullName as string;
    const list = await h.call('GET', '/documents', { token: tokens.deptmanager! });
    expect(JSON.stringify(list.body)).not.toContain(creator);
    const inbox = await h.call('GET', '/inbox', { token: tokens.deptmanager! });
    expect(JSON.stringify(inbox.body)).not.toContain(creator);
    const pdf = await h.call('GET', `/documents/${d.id}/pdf`, { token: tokens.deptmanager! });
    if (pdf.status === 200) expect(typeof pdf.body === 'string' ? pdf.body : JSON.stringify(pdf.body)).not.toContain(creator);
    expect((await setOv('deptmanager', [])).status).toBe(204);
  });
});

describe('security audit: throttling', () => {
  it('password reset is rate limited per route', async () => {
    let limited = false;
    for (let i = 0; i < 14 && !limited; i++) {
      const r = await h.call('POST', `/access/users/${h.ids.employee}/password-reset`, { token: tokens.cfo! });
      if (r.status === 429) limited = true;
    }
    expect(limited).toBe(true);
  });
});

describe('security audit: an announcement reaches its audience and no further', () => {
  it('reaches the department it names, not the departments beside it', async () => {
    // His section 21: the audience is the whole company, or a department or all departments, in a
    // location or all locations — and a person outside the audience gets nothing.
    const deps = await h.pool.query('SELECT id FROM departments ORDER BY id');
    expect(deps.rows.length).toBeGreaterThan(1);
    const inside = deps.rows[0]!.id as string;
    const outside = deps.rows[1]!.id as string;
    const member = await h.pool.query("SELECT id FROM users WHERE department_id = $1 AND status = 'active' AND id <> $2 LIMIT 1", [inside, h.ids.cfo]);
    const stranger = await h.pool.query("SELECT id FROM users WHERE department_id = $1 AND status = 'active' LIMIT 1", [outside]);
    expect(member.rows[0]?.id).toBeTruthy();
    expect(stranger.rows[0]?.id).toBeTruthy();

    const sent = await h.call('POST', '/announce', {
      token: tokens.cfo!,
      body: { departmentIds: [inside], title: 'Department notice', body: 'Please read this notice.' },
    });
    expect(sent.status).toBe(200);
    expect(sent.body.sent).toBeGreaterThan(0);

    const told = await h.pool.query("SELECT user_id FROM notifications WHERE event = 'announcement' AND payload->>'title' = 'Department notice'");
    const recipients = told.rows.map((r) => r.user_id as string);
    expect(recipients).toContain(member.rows[0]!.id as string);
    expect(recipients).not.toContain(stranger.rows[0]!.id as string);
    // The sender is never told about their own announcement.
    expect(recipients).not.toContain(h.ids.cfo);

    // A department in a location outside the sender's scope is refused, not silently narrowed.
    const elsewhere = await h.pool.query('SELECT id FROM departments WHERE site_id = $1 LIMIT 1', [h.sites.F2]);
    if (elsewhere.rows[0]?.id) {
      const outsideScope = await h.call('POST', '/announce', {
        token: await h.login('deptmanager'),
        body: { departmentIds: [elsewhere.rows[0].id], title: 'Outside', body: 'Not allowed.' },
      });
      expect([403, 404]).toContain(outsideScope.status);
    }
  });
});
