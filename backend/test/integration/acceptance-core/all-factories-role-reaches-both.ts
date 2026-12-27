import { describe, expect, it } from 'vitest';
import { placementAnchorFor } from '../../../src/domain/paper-form.js';
import { renderVoucherHtml } from '../../../src/infrastructure/pdf/voucher-pdf.js';
import { h, tokens } from './setup.js';

describe('acceptance core: slots, person stages, placement, cancel by role, both factories', () => {
it('an all-factories role reaches both factories even when its bundle omits the visibility capability', async () => {
    // Only the Administrator may raise a role to all-factories; lend the CFO that role for this test.
    await h.value.pool.query(
      `INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = 'administrator' ON CONFLICT DO NOTHING`,
      [h.value.ids.cfo],
    );
    tokens.cfo = await h.value.login('cfo');
    const role = await h.value.call('POST', '/roles', {
      token: tokens.cfo!,
      body: {
        code: 'both_factories_auditor',
        nameEn: 'Both factories auditor',
        nameAr: 'مراجع المصنعين',
        allSites: true,
        siteWideView: true,
        topApprover: false,
        adminGrantOnly: false,
        signupOffered: false,
        claimScope: 'none',
        capabilities: [],
      },
    });
    // Maker-checker: an all-factories role waits; the GM, lent administrator too, checks it.
    expect(role.status).toBe(202);
    await h.value.pool.query(
      `INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = 'administrator' ON CONFLICT DO NOTHING`,
      [h.value.ids.gm],
    );
    tokens.gm = await h.value.login('gm');
    expect((await h.value.call('POST', `/privilege-changes/${role.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
    const catalogue = await h.value.call('GET', '/roles', { token: tokens.cfo! });
    const fetched = catalogue.body.items.find((x: { code: string }) => x.code === 'both_factories_auditor');
    expect(fetched.capabilities).toContain('visibility.otherFactories');

    await h.value.pool.query(
      `INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = 'both_factories_auditor' ON CONFLICT DO NOTHING`,
      [h.value.ids.employee2],
    );
    tokens.employee2 = await h.value.login('employee2');
    const list = await h.value.call('GET', '/documents?scope=visible&page=1&page_size=50', { token: tokens.employee2! });
    expect(list.status).toBe(200);
    const siteCodes = (list.body.items as { siteCode: string }[]).map((x) => x.siteCode);
    expect(siteCodes).toContain('BNF');
  });
it('signature placement: a person beats their role, and the voucher prints at the anchor', () => {
    const placements = [
      { subjectKind: 'role' as const, roleCode: 'cfo', userId: null, anchor: 'header' },
      { subjectKind: 'person' as const, roleCode: null, userId: 'u1', anchor: 'footer' },
    ];
    expect(placementAnchorFor(placements, { userId: 'u1', roleCode: 'cfo' })).toBe('footer');
    expect(placementAnchorFor(placements, { userId: 'u2', roleCode: 'cfo' })).toBe('header');
    expect(placementAnchorFor(placements, { userId: 'u2', roleCode: 'gm' })).toBe('approvals');

    const html = renderVoucherHtml(
      {
        number: 'ACC-1', id: 'doc-1', typeCode: 'ACC', typeName: 'Acceptance', siteCode: 'BNF',
        status: 'APPROVED', statusName: 'Approved', summary: 's', amount: null, currency: null,
        creatorName: 'Hana', revision: 1, payload: { note: 'hello' },
        fields: [{ key: 'note', labelEn: 'Note', labelAr: 'ملاحظة' }],
        payment: null,
        steps: [{ step_no: 1, revision: 1, decision: 'approved', assignee_name: 'Adel', decided_at: null }],
        workflowSteps: [{ stepNo: 1, roleCode: null }],
        roleNames: {},
        signatures: [{
          stepNo: 1, revision: 1, signerUserId: 'u1', signerName: 'Adel Accounts Admin',
          signerPublicId: 'FL-1', signerRoleCode: 'accounts_admin', dataUrl: 'data:image/png;base64,AAAA',
        }],
        signaturePlacements: [{ subjectKind: 'person', roleCode: null, userId: 'u1', anchor: 'note' }],
      },
      'en',
      'http://localhost/documents/doc-1',
    );
    // The mark sits beside the note field, named, and not in the approvals table cell.
    const noteRow = html.split('\n').find((line) => line.includes('hello')) ?? '';
    expect(noteRow).toContain('Adel Accounts Admin');
    expect(html).toContain('sigbox--placed');
  });
});
