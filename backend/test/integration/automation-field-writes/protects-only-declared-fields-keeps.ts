import { describe, expect, it } from 'vitest';
import { h, token, newWorkflow, save, node, edge, publish, pumpUntil } from './setup.js';

describe('what a workflow may write to a paper', () => {
it('protects only the declared fields and keeps the selection on existing papers', async () => {
    const keys = ['purpose', 'note'];
    const type = {
      nameEn: 'Approval field proof', nameAr: 'اختبار حقول الاعتماد', creatorRoles: ['standard_user'],
      enabled: true, amountRequired: false, minAttachments: 0, terminalState: 'APPROVED', approvalFields: ['purpose'],
      fields: keys.map((key) => ({ key, type: 'text', required: false, labelEn: key, labelAr: 'وصف الحقل' })),
      steps: [{ roleCode: 'cfo', resolver: 'fixed_role', actionKind: 'approve' }],
    };
    const added = await h.value.call('POST', '/admin/document-types', { token: token.value, body: { ...type, code: 'AFW' } });
    expect(added.status, JSON.stringify(added.body)).toBe(201);
    const typeId = added.body.id as string;
    const granted = await h.value.call('PUT', `/access/users/${h.value.ids.employee}`, { token: token.value, body: { typeCodes: ['CDV', 'AFW'], siteIds: [h.value.sites.F1] } });
    expect(granted.status, JSON.stringify(granted.body)).toBe(202);
    const gm = await h.value.login('gm');
    expect((await h.value.call('POST', `/privilege-changes/${granted.body.privilegeChangeRequestId}/approve`, { token: gm, body: {} })).status).toBe(200);
    const employee = await h.value.login('employee');
    const createPaper = async (summary: string) => {
      const result = await h.value.call('POST', '/documents', { token: employee, body: {
        typeCode: 'AFW', siteId: h.value.sites.F1, summary, amount: '10.00', currency: 'EGP', payload: { purpose: 'original', note: 'original' },
      } });
      expect(result.status, JSON.stringify(result.body)).toBe(201);
      return result.body as { id: string; version: number };
    };
    const oldPaper = await createPaper('Old selection');
    const edited = await h.value.call('PUT', `/admin/document-types/${typeId}`, { token: token.value, body: { ...type, approvalFields: ['note'] } });
    expect(edited.status, JSON.stringify(edited.body)).toBe(200);
    const newPaper = await createPaper('New selection');

    const start = async (field: string) => {
      const id = await newWorkflow(`write ${field} on AFW`);
      await save(id, [
        node('t', 'trigger', { type: 'paper_submitted', typeCodes: ['AFW'] }),
        node('f', 'action', { action: 'set_field', target: 'trigger_paper', field, value: field === 'amount' ? '12.00' : 'updated' }),
        node('e', 'end', {}),
      ], [edge('t', 'f'), edge('f', 'e')]);
      await publish(id);
      return id;
    };
    const purposeFlow = await start('purpose');
    const amountFlow = await start('amount');
    for (const [paper, expected] of [[oldPaper, 'failed'], [newPaper, 'succeeded']] as const) {
      const submitted = await h.value.call('POST', `/documents/${paper.id}/submit`, { token: employee, body: { version: paper.version } });
      expect(submitted.status, JSON.stringify(submitted.body)).toBe(204);
      const runFor = async (workflow: string) => (await h.value.pool.query<{ status: string; reason_code: string | null }>(
        'SELECT status, reason_code FROM automation_runs WHERE workflow_id = $1 AND document_id = $2', [workflow, paper.id],
      )).rows[0];
      await pumpUntil(h.value.services.automationEngine, async () => (await runFor(purposeFlow))?.status === expected && (await runFor(amountFlow))?.status === 'succeeded');
      if (expected === 'failed') expect((await runFor(purposeFlow))?.reason_code).toBe('field_not_writable_in_state');
      const actual = await h.value.call('GET', `/documents/${paper.id}`, { token: employee });
      expect(actual.body.status).toBe('IN_REVIEW');
      expect(actual.body.payload.purpose).toBe(expected === 'failed' ? 'original' : 'updated');
      expect(actual.body.amount).toBe('12.00');
    }
  }, 120_000);
});
