import { beforeAll, describe, expect, it } from 'vitest';
import { h } from './migration-and-role-equivalence.js';

describe('field-level control reaches the payload', () => {
  let token = '';
  let docId = '';

  beforeAll(async () => {
    token = await h.value.login('employee');
    const r = await h.value.call('POST', '/documents', {
      token,
      body: { typeCode: 'CDV', siteId: h.value.sites.F1, summary: 'Field control', amount: '1250.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' } },
    });
    expect(r.status).toBe(201);
    docId = r.body.id;
  }, 60_000);

  async function fieldRule(code: string, action: string, field: string | null, effect: 'allow' | 'deny') {
    await h.value.pool.query(
      `INSERT INTO access_rules (code, subject_kind, subject_user_id, action, resource_kind, resource_name, effect, origin, note)
       VALUES ($1, 'person', $2, $3, $4, $5, $6, 'manual', 'Test field rule')`,
      [code, h.value.ids.employee, action, field === null ? 'global' : 'field', field, effect],
    );
  }

  it('an account that may not see the amount gets no amount key at all, on the paper or on the print sheet', async () => {
    await fieldRule('test:field:amount', 'documents.viewAmount', 'amount', 'deny');
    const detail = await h.value.call('GET', `/documents/${docId}`, { token });
    expect(detail.status).toBe(200);
    expect('amount' in detail.body).toBe(false);
    const principal = await h.value.services.users.loadPrincipal(h.value.pool, h.value.ids.employee as string);
    const sheet = await h.value.services.documentReads.printSheet(principal!, docId);
    expect('amount' in sheet.detail).toBe(false);
    await h.value.pool.query(`DELETE FROM access_rules WHERE code = 'test:field:amount'`);
    const back = await h.value.call('GET', `/documents/${docId}`, { token });
    expect(back.body.amount).toBe('1250.00');
  });

  it('a hidden field is absent from the payload and from the field list, not blanked', async () => {
    await fieldRule('test:field:payee', 'documents.viewField', 'payee', 'deny');
    const detail = await h.value.call('GET', `/documents/${docId}`, { token });
    expect(detail.body.payload).not.toHaveProperty('payee');
    expect(detail.body.payload).toHaveProperty('purpose', 'Test');
    expect(detail.body.fields.map((f: { key: string }) => f.key)).not.toContain('payee');
    const principal = await h.value.services.users.loadPrincipal(h.value.pool, h.value.ids.employee as string);
    const sheet = await h.value.services.documentReads.printSheet(principal!, docId);
    expect(sheet.detail.payload).not.toHaveProperty('payee');
    expect(sheet.fields.map((f) => f.key)).not.toContain('payee');
    await h.value.pool.query(`DELETE FROM access_rules WHERE code = 'test:field:payee'`);
  });
});

describe('a refusal says which rule refused', () => {
  const setOv = (token: string, overrides: unknown[]) => h.value.call('PUT', `/access/users/${h.value.ids.employee}/capabilities`, { token, body: { overrides } });

  it('names the rule when a rule refused, and says no rule allowed it when none did', async () => {
    const token = await h.value.login('employee');
    const cfo = await h.value.login('cfo');
    // No rule allows the employee to change capabilities, so the refusal says exactly that.
    const none = await setOv(token, []);
    expect(none.status).toBe(403);
    expect(none.body.error.code).toBe('forbidden');
    expect(none.body.error.ruleReason).toBe('no-matching-rule');
    // A rule that refuses is named in the refusal.
    const denied = await h.value.call('PUT', `/access/users/${h.value.ids.employee}/capabilities`, { token: cfo, body: { overrides: [{ key: 'admin.userRoles', effect: 'deny' }] } });
    expect(denied.status).toBe(204);
    const named = await setOv(token, []);
    expect(named.status).toBe(403);
    expect(named.body.error.ruleReason).toBe('rule');
    expect(named.body.error.rule).toBe(`override:${h.value.ids.employee}:admin.userRoles:all:-:deny`);
    await h.value.call('PUT', `/access/users/${h.value.ids.employee}/capabilities`, { token: cfo, body: { overrides: [] } });
  });
});
