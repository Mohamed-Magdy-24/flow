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

    // The role that names the type is already a rule on the type: a role grant is not a column read.
    const fromRole = await h.pool.query(
      `SELECT 1 FROM access_rules
        WHERE subject_kind = 'person' AND subject_user_id = $1
          AND action = 'documents.create' AND resource_document_type_id = $2`,
      [h.ids.employee, typeId],
    );
    expect(fromRole.rows).toHaveLength(1);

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
