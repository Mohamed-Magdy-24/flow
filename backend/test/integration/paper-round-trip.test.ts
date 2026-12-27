import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PAPER_PERMISSION, type PaperGrantInput } from '../../src/domain/paper-permissions.js';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'finance', 'employee', 'employee2', 'accountsadmin']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const stepOf = (roleCode: string) => ({
  roleCode,
  resolver: roleCode === 'dept_manager' ? 'creator_department_manager' : roleCode === 'factory_manager' ? 'creator_factory_manager' : 'fixed_role',
  actionKind: 'approve',
});

async function createType(code: string): Promise<void> {
  const r = await h.call('POST', '/admin/document-types', {
    token: tokens.cfo!,
    body: {
      code,
      nameEn: `${code} paper`,
      nameAr: `ورقة ${code}`,
      creatorRoles: ['standard_user'],
      amountRequired: false,
      minAttachments: 0,
      enabled: true,
      terminalState: 'APPROVED',
      fields: [{ key: 'note', type: 'text', required: true, labelKey: 'custom.note', labelEn: 'Note', labelAr: 'ملاحظة' }],
      steps: [stepOf('dept_manager'), stepOf('factory_manager')],
    },
  });
  expect(r.status).toBe(201);
}

async function idOf(key: string): Promise<string> {
  const me = await h.call('GET', '/me', { token: tokens[key]! });
  return me.body.id as string;
}

async function setAccess(userId: string, body: { typeCodes: string[]; siteIds: string[] }): Promise<void> {
  const r = await h.call('PUT', `/access/users/${userId}`, { token: tokens.cfo!, body });
  if (r.status === 202) {
    expect((await h.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
  } else {
    expect(r.status).toBe(204);
  }
}

async function setRights(userId: string, grants: PaperGrantInput[], token: string): Promise<void> {
  const r = await h.call('PUT', `/access/users/${userId}/paper-permissions`, { token, body: { grants } });
  if (r.status === 202) {
    const checker = token === tokens.gm ? tokens.cfo! : tokens.gm!;
    expect((await h.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: checker, body: {} })).status).toBe(200);
  } else {
    expect(r.status).toBe(200);
  }
}

/** A paper raised in BNF by the standard user, submitted so its paper original can travel. */
async function submitted(typeCode: string): Promise<string> {
  const draft = await h.call('POST', '/documents', { token: tokens.employee!, body: { typeCode, siteId: h.sites.F1, summary: 'Round trip', payload: { note: 'x' } } });
  expect(draft.status).toBe(201);
  expect((await h.call('POST', `/documents/${draft.body.id}/submit`, { token: tokens.employee!, body: { version: draft.body.version } })).status).toBe(204);
  return draft.body.id as string;
}

const paperOf = async (id: string) => (await h.call('GET', `/tracking/documents/${id}/paper`, { token: tokens.cfo! })).body;

/** The movement log as one line per movement: the route, and whether the other factory signed for it. */
const routeLog = async (id: string): Promise<string[]> => {
  const r = await h.call('GET', `/tracking/documents/${id}/movements`, { token: tokens.cfo! });
  expect(r.status).toBe(200);
  return (r.body.items as { fromSiteCode: string | null; toSiteCode: string; receivedAt: string | null }[]).map(
    (m) => `${m.fromSiteCode}->${m.toSiteCode} ${m.receivedAt ? 'signed for' : 'on its way'}`,
  );
};

/** The factories the send dialog offers, which is what the API would accept from where the paper is. */
const sendable = async (id: string, token = tokens.cfo!): Promise<string[]> => {
  const r = await h.call('GET', `/tracking/documents/${id}/movement-targets`, { token });
  expect(r.status).toBe(200);
  return (r.body.items as { code: string }[]).map((s) => s.code);
};

const send = async (id: string, toSiteId: string, token = tokens.cfo!, note?: string) =>
  h.call('POST', `/tracking/documents/${id}/movements`, { token, body: { toSiteId, ...(note ? { note } : {}) } });

const receive = async (id: string, movementId: string, token = tokens.cfo!) =>
  h.call('POST', `/tracking/documents/${id}/movements/${movementId}/receive`, { token });

describe('the paper original travelling back the way it came', () => {
  it('leaves from the factory it is in, so BNF to RNF and back both work and the log and the location agree', async () => {
    await createType('RTN');
    await setAccess(await idOf('employee'), { typeCodes: ['RTN'], siteIds: [h.sites.F1] });
    const cfo = await idOf('cfo');
    await setRights(
      cfo,
      [
        { permission: PAPER_PERMISSION.send, siteId: h.sites.F1, counterpartSiteId: h.sites.F2 },
        { permission: PAPER_PERMISSION.send, siteId: h.sites.F2, counterpartSiteId: h.sites.F1 },
        { permission: PAPER_PERMISSION.receive, siteId: h.sites.F1 },
        { permission: PAPER_PERMISSION.receive, siteId: h.sites.F2 },
      ],
      tokens.gm!,
    );

    const id = await submitted('RTN');

    // Raised in BNF: the paper is there, nothing has moved, and RNF is the one factory it can go to.
    expect(await paperOf(id)).toMatchObject({ currentSiteCode: 'BNF', holder: null, location: null });
    expect(await routeLog(id)).toEqual([]);
    expect(await sendable(id)).toEqual(['RNF']);

    // Sent to RNF: the movement is open and the tracked location has already followed the paper.
    const first = await send(id, h.sites.F2, tokens.cfo!, 'The signed original');
    expect(first.status).toBe(201);
    expect(await routeLog(id)).toEqual(['BNF->RNF on its way']);
    expect(await paperOf(id)).toMatchObject({ currentSiteCode: 'RNF' });
    expect((await h.pool.query('SELECT paper_site_id FROM documents WHERE id = $1', [id])).rows[0].paper_site_id).toBe(h.sites.F2);

    // Signed for in RNF: the movement closes and the paper is recorded as held there.
    expect((await receive(id, first.body.id)).status).toBe(204);
    expect(await routeLog(id)).toEqual(['BNF->RNF signed for']);
    expect(await paperOf(id)).toMatchObject({ currentSiteCode: 'RNF', holder: 'Chadi CFO', location: 'RNF' });

    // The way back: from RNF the dialog offers BNF, because that is the route the CFO holds from RNF.
    expect(await sendable(id)).toEqual(['BNF']);
    const back = await send(id, h.sites.F1);
    expect(back.status).toBe(201);
    expect(await routeLog(id)).toEqual(['BNF->RNF signed for', 'RNF->BNF on its way']);
    expect(await paperOf(id)).toMatchObject({ currentSiteCode: 'BNF' });

    expect((await receive(id, back.body.id)).status).toBe(204);
    expect(await routeLog(id)).toEqual(['BNF->RNF signed for', 'RNF->BNF signed for']);
    expect(await paperOf(id)).toMatchObject({ currentSiteCode: 'BNF', holder: 'Chadi CFO', location: 'BNF' });

    // Sending a paper to the factory it is already in is still refused, from the factory it is in now.
    const nowhere = await send(id, h.sites.F1);
    expect(nowhere.status).toBe(422);
    expect(nowhere.body.error.message).toMatch(/already at that factory/);
  });

  it('refuses the way back to an account that only holds the route the paper came by, and says which factory', async () => {
    await createType('RTX');
    await setAccess(await idOf('employee'), { typeCodes: ['RTX'], siteIds: [h.sites.F1] });
    await setRights(
      await idOf('accountsadmin'),
      [
        { permission: PAPER_PERMISSION.send, siteId: h.sites.F1, counterpartSiteId: h.sites.F2 },
        { permission: PAPER_PERMISSION.receive, siteId: h.sites.F1 },
        { permission: PAPER_PERMISSION.receive, siteId: h.sites.F2 },
      ],
      tokens.finance!,
    );

    const id = await submitted('RTX');
    const sent = await send(id, h.sites.F2, tokens.accountsadmin!);
    expect(sent.status).toBe(201);
    expect((await receive(id, sent.body.id, tokens.accountsadmin!)).status).toBe(204);

    // Standing in RNF with a right that starts in BNF, the dialog offers nothing at all.
    const targets = await h.call('GET', `/tracking/documents/${id}/movement-targets`, { token: tokens.accountsadmin! });
    expect(targets.body).toMatchObject({ currentSiteCode: 'RNF', items: [] });

    const refused = await send(id, h.sites.F1, tokens.accountsadmin!);
    expect(refused.status).toBe(403);
    expect(refused.body.error.message).toBe('Sending the paper from RNF to that factory is not allowed for your account');

    // The refusal left the paper where it was: still in RNF, with the one movement it arrived by.
    expect(await paperOf(id)).toMatchObject({ currentSiteCode: 'RNF' });
    expect(await routeLog(id)).toEqual(['BNF->RNF signed for']);
  });
});
