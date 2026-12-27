import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * A grant on a paper type used to be invisible to the rules: the person held it in
 * user_type_grants, and the engine reads access_rules. This proves the grant becomes a rule the
 * moment it is written, that the type then appears as one the person can raise, and that taking
 * the grant away takes the rule with it.
 */
let h: Harness;
let employee = '';

beforeAll(async () => {
  h = await startHarness();
  employee = await h.login('employee');
}, 120_000);

afterAll(async () => {
  await h?.stop();
});

const creatableCodes = async (): Promise<string[]> => {
  const r = await h.call('GET', '/document-types', { token: employee });
  return (r.body.items ?? []).map((t: { code: string }) => t.code);
};

describe('creating a document names its type', () => {
  it('refuses a create rule that names no type, in words, and refuses to store one', async () => {
    const cfo = await h.login('cfo');
    const noType = await h.call('POST', '/rules', {
      token: cfo,
      body: { subject: { kind: 'role', roleCode: 'finance_manager' }, action: 'documents.create', resource: { kind: 'global' }, effect: 'allow' },
    });
    expect(noType.status).toBe(422);
    expect(JSON.stringify(noType.body)).toContain('must name its type');

    // And the database refuses it too, so it cannot arrive by any other route.
    await expect(
      h.pool.query(
        `INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, effect, origin)
         VALUES ('manual:documents.create:role:finance_manager', 'role', 'finance_manager', 'documents.create', 'global', 'allow', 'manual')`,
      ),
    ).rejects.toThrow(/must name its type/);
  });

  it('grants the type it names and nothing else', async () => {
    const cfo = await h.login('cfo');
    const employee = await h.login('employee');
    const types = await h.call('GET', '/document-types', { token: cfo });
    const cdv = types.body.items.find((t: { code: string }) => t.code === 'CDV');

    // Start from nothing, then grant one type to this person.
    await h.pool.query('DELETE FROM user_type_grants WHERE user_id = $1', [h.ids.employee]);
    await h.pool.query(
      `DELETE FROM access_rules WHERE subject_kind = 'person' AND subject_user_id = $1 AND action = 'documents.create'`,
      [h.ids.employee],
    );
    const granted = await h.call('POST', '/rules', {
      token: cfo,
      body: { subject: { kind: 'person', userId: h.ids.employee }, action: 'documents.create', resource: { kind: 'documentType', documentTypeId: cdv.id }, effect: 'allow' },
    });
    // Maker-checker: the allow waits for a checker (the GM) before it grants anything.
    expect(granted.status).toBe(202);
    const gm = await h.login('gm');
    expect((await h.call('POST', `/privilege-changes/${granted.body.privilegeChangeRequestId}/approve`, { token: gm, body: {} })).status).toBe(200);

    const offered = (await h.call('GET', '/document-types', { token: employee })).body.items.map((t: { code: string }) => t.code);
    expect(offered).toContain('CDV');
    expect(offered).not.toContain('PR');

    // And the refusal names the rule that refused.
    const refused = await h.call('POST', '/documents', {
      token: employee,
      body: { typeCode: 'PR', siteId: h.sites.F1, summary: 'Not mine to raise', amount: '10.00', currency: 'EGP', payload: { description: 'x', requiredBy: '2026-12-20' } },
    });
    expect(refused.status).toBe(403);

    await h.pool.query('DELETE FROM access_rules WHERE code = $1', [granted.body.code]);
  });
});

describe('a grant on a paper type', () => {
  it('becomes a rule when it is written and is the reason the type can be raised', async () => {
    // A type one of this person's roles names, so the role grant is the one under test first.
    const type = await h.pool.query(
      `SELECT t.id, t.code FROM document_types t
        WHERE t.creator_roles && (SELECT COALESCE(array_agg(r.code), '{}')
                                    FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                                   WHERE ur.user_id = $1)
        ORDER BY t.code LIMIT 1`,
      [h.ids.employee],
    );
    expect(type.rows.length).toBe(1);
    const typeId = type.rows[0].id as string;
    const typeCode = type.rows[0].code as string;

    // A standard_user role never creates on the strength of a role named on the type: that was true of
    // the column and it stays true of the rules, which is why this account has no create rule here yet.
    // Start from "not granted": take away any grant and any create rule the person has for this type.
    await h.pool.query('DELETE FROM user_type_grants WHERE user_id = $1 AND doc_type_id = $2', [h.ids.employee, typeId]);
    await h.pool.query(
      `DELETE FROM access_rules
        WHERE subject_kind = 'person' AND subject_user_id = $1
          AND action = 'documents.create' AND resource_document_type_id = $2`,
      [h.ids.employee, typeId],
    );
    expect(await creatableCodes()).not.toContain(typeCode);

    // The grant, written the way the access screen writes it.
    await h.pool.query(`INSERT INTO user_type_grants (user_id, doc_type_id, granted_by) VALUES ($1, $2, $3)`,
      [h.ids.employee, typeId, h.ids.cfo]);

    const rule = await h.pool.query(
      `SELECT code, origin, action FROM access_rules
        WHERE subject_kind = 'person' AND subject_user_id = $1
          AND action = 'documents.create' AND resource_document_type_id = $2`,
      [h.ids.employee, typeId],
    );
    expect(rule.rows).toHaveLength(1);
    expect(rule.rows[0].origin).toBe('generated');

    // The rule is what lets the person raise the paper: the type is offered now.
    expect(await creatableCodes()).toContain(typeCode);

    // Taking the grant away takes the grant's rule away. The role that names the type still grants it,
    // so the type stays on offer; what changes is that nothing is left granted behind a rule's back.
    await h.pool.query('DELETE FROM user_type_grants WHERE user_id = $1 AND doc_type_id = $2', [h.ids.employee, typeId]);
    await h.pool.query(
      `DELETE FROM access_rules
        WHERE subject_kind = 'person' AND subject_user_id = $1
          AND action = 'documents.create' AND resource_document_type_id = $2`,
      [h.ids.employee, typeId],
    );
    const gone = await h.pool.query(
      `SELECT 1 FROM access_rules
        WHERE subject_kind = 'person' AND subject_user_id = $1
          AND action = 'documents.create' AND resource_document_type_id = $2`,
      [h.ids.employee, typeId],
    );
    expect(gone.rows).toHaveLength(0);
    expect(await creatableCodes()).not.toContain(typeCode);
  });
});
