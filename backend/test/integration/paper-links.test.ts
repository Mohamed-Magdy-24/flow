import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'factorymanager', 'cfo']) tokens[key] = await h.login(key);
  // Configure the node as the GM and CFO would: stage one of the CDV cycle produces a PR that must be
  // approved before the voucher can move. Nothing about this pair is written in the source.
  await h.pool.query(
    `UPDATE cycle_nodes SET spawns = '[{"typeCode":"PR","required":true}]'::jsonb
     WHERE step_no = 1 AND workflow_id = (SELECT workflow_id FROM document_types WHERE code = 'CDV')`,
  );
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function draft(typeCode: 'CDV' | 'PR', as = 'employee') {
  const payload =
    typeCode === 'PR'
      ? { description: 'Spare bearings', requiredBy: '2026-12-20' }
      : { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts' };
  const r = await h.call('POST', '/documents', {
    token: tokens[as]!,
    body: { typeCode, siteId: h.sites.F1, summary: `Link test ${typeCode}`, amount: typeCode === 'PR' ? null : '900.00', currency: 'EGP', payload },
  });
  expect(r.status).toBe(201);
  return r.body as { id: string; version: number };
}

/** The spawned paper is a draft the creator fills in, so the test fills it before submitting. */
async function fill(id: string, as = 'employee') {
  const v = await version(id, as);
  const r = await h.call('PATCH', `/documents/${id}`, {
    token: tokens[as]!,
    body: { version: v, summary: 'Purchase for the voucher', amount: null, currency: 'EGP', payload: { description: 'Spare bearings', requiredBy: '2026-12-20' } },
  });
  expect([200, 204]).toContain(r.status);
}

const version = async (id: string, as: string) => (await h.call('GET', `/documents/${id}`, { token: tokens[as]! })).body.version as number;

describe('papers that depend on papers', () => {
  it('raises the configured child on approval, links it, and shows the tree both ways', async () => {
    const { id } = await draft('CDV');
    await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: await version(id, 'employee') } });
    const approved = await h.call('POST', `/documents/${id}/approve`, { token: tokens.deptmanager!, body: { version: await version(id, 'deptmanager') } });
    expect(approved.status).toBe(204);

    const tree = await h.call('GET', `/documents/${id}/links`, { token: tokens.employee! });
    expect(tree.status).toBe(200);
    expect(tree.body.children).toHaveLength(1);
    const child = tree.body.children[0];
    expect(child.childStatus).toBe('DRAFT');
    expect(child.required).toBe(true);
    // Codes are read live from the papers themselves, both ways.
    expect(child.childTypeCode).toBe('PR');
    expect(child.childCode).toMatch(/^PR-/);

    const back = await h.call('GET', `/documents/${child.childId}/links`, { token: tokens.employee! });
    expect(back.body.parents).toHaveLength(1);
    expect(back.body.parents[0].parentId).toBe(id);
    expect(back.body.parents[0].parentStatus).toBe('IN_REVIEW');
    expect(back.body.parents[0].parentTypeCode).toBe('CDV');
    expect(back.body.parents[0].parentCode).toMatch(/^CDV-/);
    expect(back.body.parents[0].parentCode).toBe(back.body.parents[0].parentNumber);
  });

  it('refuses to submit a child while its required parent is not approved', async () => {
    const { id } = await draft('CDV');
    await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: await version(id, 'employee') } });
    await h.call('POST', `/documents/${id}/approve`, { token: tokens.deptmanager!, body: { version: await version(id, 'deptmanager') } });
    const tree = await h.call('GET', `/documents/${id}/links`, { token: tokens.employee! });
    const childId = tree.body.children[0].childId as string;

    await fill(childId);
    const blocked = await h.call('POST', `/documents/${childId}/submit`, { token: tokens.employee!, body: { version: await version(childId, 'employee') } });
    expect(blocked.status).toBe(403);
    // The refusal names the parent and its state, so the screen can say which paper is holding this one up
    // rather than "You are not allowed to do that", which sends the person to ask for a right they hold.
    expect(blocked.body.error.fields.link).toBe('linked_parent_not_approved');
    expect(blocked.body.error.fields.parentStatus).toBe('IN_REVIEW');
    expect(blocked.body.error.fields.parentNumber).toMatch(/^[A-Z]+-/);
    expect(blocked.body.error.message).toContain(blocked.body.error.fields.parentNumber);
  });

  it('lets the child through when the link is informational', async () => {
    const { id } = await draft('CDV');
    await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: await version(id, 'employee') } });
    await h.call('POST', `/documents/${id}/approve`, { token: tokens.deptmanager!, body: { version: await version(id, 'deptmanager') } });
    const tree = await h.call('GET', `/documents/${id}/links`, { token: tokens.employee! });
    const childId = tree.body.children[0].childId as string;

    await h.pool.query('UPDATE document_links SET required = false WHERE child_document_id = $1', [childId]);
    await fill(childId);
    const allowed = await h.call('POST', `/documents/${childId}/submit`, { token: tokens.employee!, body: { version: await version(childId, 'employee') } });
    expect(allowed.status).toBe(204);
  });
});
