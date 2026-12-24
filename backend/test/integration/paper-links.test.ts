import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';
import { ReferenceService } from '../../src/application/reference-service.js';
import { AuditRepository } from '../../src/infrastructure/repositories/audit-repository.js';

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

  it('carries the one Navision serial to the dependent paper, and shows each flow only to whom it is allowed', async () => {
    // Both types declare the same reference field: Navision alone writes it, never a person.
    await h.pool.query(
      `UPDATE document_types SET form_schema = jsonb_set(form_schema, '{fields}',
         (form_schema->'fields') || '[{"key":"navCode","type":"text","required":false,"labelKey":"custom.navCode","labelEn":"NAV code","labelAr":"NAV","reference":true}]'::jsonb)
       WHERE code IN ('CDV','PR') AND NOT (form_schema->'fields' @> '[{"key":"navCode"}]'::jsonb)`,
    );
    const references = new ReferenceService(h.pool, new AuditRepository());

    // Code arrives after the child exists: it propagates to the dependent paper in the same write.
    const first = await draft('CDV');
    await h.call('POST', `/documents/${first.id}/submit`, { token: tokens.employee!, body: { version: await version(first.id, 'employee') } });
    await h.call('POST', `/documents/${first.id}/approve`, { token: tokens.deptmanager!, body: { version: await version(first.id, 'deptmanager') } });
    let tree = await h.call('GET', `/documents/${first.id}/links`, { token: tokens.employee! });
    const firstChild = tree.body.children[0].childId as string;
    expect(tree.body.children[0].childNavCode).toBeNull();
    await references.write({ documentId: first.id, fieldKey: 'navCode', value: 'NAV-700001', integrationId: null, callId: null });
    tree = await h.call('GET', `/documents/${first.id}/links`, { token: tokens.employee! });
    expect(tree.body.children[0].childNavCode).toBe('NAV-700001');
    const childDetail = await h.call('GET', `/documents/${firstChild}`, { token: tokens.employee! });
    expect(childDetail.body.references.find((r: { fieldKey: string }) => r.fieldKey === 'navCode')?.value).toBe('NAV-700001');
    const back = await h.call('GET', `/documents/${firstChild}/links`, { token: tokens.employee! });
    expect(back.body.parents[0].parentNavCode).toBe('NAV-700001');

    // Code already on the parent when the child is raised: the child is born carrying it.
    const second = await draft('CDV');
    await references.write({ documentId: second.id, fieldKey: 'navCode', value: 'NAV-700002', integrationId: null, callId: null });
    await h.call('POST', `/documents/${second.id}/submit`, { token: tokens.employee!, body: { version: await version(second.id, 'employee') } });
    await h.call('POST', `/documents/${second.id}/approve`, { token: tokens.deptmanager!, body: { version: await version(second.id, 'deptmanager') } });
    tree = await h.call('GET', `/documents/${second.id}/links`, { token: tokens.employee! });
    expect(tree.body.children[0].childNavCode).toBe('NAV-700002');

    // Visibility follows paper permission: take the PR type away from the employee and the
    // dependent paper leaves their tree, while the CDV flow itself stays. Grant it back and
    // the second paper's flow appears again.
    const employeeId = (await h.pool.query("SELECT id FROM users WHERE email LIKE 'employee@%'")).rows[0].id as string;
    const prType = (await h.pool.query("SELECT id, creator_roles FROM document_types WHERE code = 'PR'")).rows[0];
    try {
      await h.pool.query('DELETE FROM user_type_grants WHERE user_id = $1 AND doc_type_id = $2', [employeeId, prType.id]);
      await h.pool.query("UPDATE document_types SET creator_roles = '{}' WHERE id = $1", [prType.id]);
      await h.pool.query('SELECT flow_refresh_person_rules($1)', [employeeId]);
      const hidden = await h.call('GET', `/documents/${second.id}/links`, { token: tokens.employee! });
      expect(hidden.status).toBe(200);
      expect(hidden.body.children).toHaveLength(0);
      // The administrator who defined the cycle still sees the whole tree.
      const admin = await h.call('GET', `/documents/${second.id}/links`, { token: tokens.cfo! });
      expect(admin.body.children).toHaveLength(1);
    } finally {
      await h.pool.query('UPDATE document_types SET creator_roles = $2 WHERE id = $1', [prType.id, prType.creator_roles]);
      await h.pool.query('INSERT INTO user_type_grants (user_id, doc_type_id, granted_by) VALUES ($1,$2,$1) ON CONFLICT DO NOTHING', [employeeId, prType.id]);
      await h.pool.query('SELECT flow_refresh_person_rules($1)', [employeeId]);
    }
    const shown = await h.call('GET', `/documents/${second.id}/links`, { token: tokens.employee! });
    expect(shown.body.children).toHaveLength(1);
    expect(shown.body.children[0].childNavCode).toBe('NAV-700002');
  });
});
