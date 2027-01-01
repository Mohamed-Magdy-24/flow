import { describe, expect, it } from 'vitest';
import { renderVoucherHtml, type VoucherData } from '../../src/infrastructure/pdf/voucher-pdf.js';

const PNG_DATA_URL = 'data:image/png;base64,iVBORw0KGgo=';

function voucher(overrides: Partial<VoucherData> = {}): VoucherData {
  return {
    number: 'CDV-BNF-2026-00001',
    id: '11111111-1111-1111-1111-111111111111',
    typeCode: 'CDV',
    typeName: 'Cash disbursement voucher',
    siteCode: 'BNF',
    status: 'APPROVED',
    statusName: 'Approved',
    summary: 'Spare parts',
    amount: '1500.50',
    currency: 'EGP',
    creatorName: 'Hana Employee',
    revision: 1,
    payload: { payee: 'Delta Supplies' },
    payment: null,
    steps: [
      { step_no: 1, revision: 1, decision: 'approved', assignee_name: 'Dina Department Manager', decided_at: '2026-12-13T10:00:00.000Z', signed: true, signer_name: 'Dina Department Manager', signer_public_id: 'FL-7' },
    ],
    workflowSteps: [{ stepNo: 1, roleCode: 'dept_manager' }],
    // As the PDF route supplies them: the catalogue names keyed by code (migration 091).
    roleNames: { dept_manager: { en: 'Department Manager', ar: 'مدير القسم' } },
    signatures: [{ stepNo: 1, revision: 1, signerName: 'Dina Department Manager', signerPublicId: 'FL-7', signerRoleCode: 'dept_manager', dataUrl: PNG_DATA_URL }],
    ...overrides,
  };
}

describe('the printed voucher carries whose signature each mark is', () => {
  it('prints the signature picture with the signer name and Flow ID under it', () => {
    const html = renderVoucherHtml(voucher(), 'en', 'https://flow.example/documents/1');
    expect(html).toContain(`src="${PNG_DATA_URL}"`);
    expect(html).toContain('<figcaption>Dina Department Manager · FL-7</figcaption>');
    expect(html).toContain('Department Manager</td>');
    // A bare code never reaches the paper.
    expect(html).not.toContain('dept_manager');
    expect(html).toContain('Approved</td>');
  });

  it('falls back to the step’s own name for a paper signed before identities were stamped', () => {
    const html = renderVoucherHtml(
      voucher({
        signatures: [{ stepNo: 1, revision: 1, signerName: '', signerPublicId: '', signerRoleCode: null, dataUrl: PNG_DATA_URL }],
        steps: [{ step_no: 1, revision: 1, decision: 'approved', assignee_name: 'Dina Department Manager', decided_at: '2026-12-13T10:00:00.000Z', signed: true }],
      }),
      'ar',
      'https://flow.example/documents/1',
    );
    expect(html).toContain('<figcaption>Dina Department Manager</figcaption>');
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('مدير القسم');
  });

  it('leaves the cell empty for a stage decided without a signature', () => {
    const html = renderVoucherHtml(voucher({ signatures: [] }), 'en', 'https://flow.example/documents/1');
    expect(html).not.toContain('class="sig"');
  });
});

describe('a signature placed at a field prints even when the field is empty', () => {
  it('adds the field row for the mark instead of dropping it', () => {
    const html = renderVoucherHtml(
      voucher({
        payload: {},
        fields: [{ key: 'note', labelEn: 'Note', labelAr: 'ملاحظة' }],
        signatures: [{ stepNo: 1, revision: 1, signerUserId: 'u1', signerName: 'Dina Department Manager', signerPublicId: 'FL-7', signerRoleCode: 'dept_manager', dataUrl: PNG_DATA_URL }],
        signaturePlacements: [{ subjectKind: 'person', roleCode: null, userId: 'u1', anchor: 'note' }],
      }),
      'en',
      'https://flow.example/documents/1',
    );
    expect(html).toContain('<th>Note</th>');
    expect(html).toContain(`src="${PNG_DATA_URL}"`);
    expect(html).toContain('<figcaption>Dina Department Manager · FL-7</figcaption>');
  });

  it('still prints the mark when its anchor names nothing on the sheet any more', () => {
    const html = renderVoucherHtml(
      voucher({
        signatures: [{ stepNo: 1, revision: 1, signerUserId: 'u1', signerName: 'Dina Department Manager', signerPublicId: 'FL-7', signerRoleCode: 'dept_manager', dataUrl: PNG_DATA_URL }],
        signaturePlacements: [{ subjectKind: 'person', roleCode: null, userId: 'u1', anchor: 'removedField' }],
      }),
      'en',
      'https://flow.example/documents/1',
    );
    expect(html).toContain(`src="${PNG_DATA_URL}"`);
  });
});

/**
 * The signature is the role's (his line 304). The sheet therefore places the mark where that role's
 * placement says, and prints the name of the person who actually signed at the role: the same form
 * signed by a different department manager prints that manager's name in the same place.
 */
describe('a role placement names whoever signed at that role', () => {
  const twoSigners = (signerName: string) =>
    voucher({
      payload: {},
      fields: [{ key: 'reviewed_by', labelEn: 'Reviewed by', labelAr: 'راجعه' }],
      workflowSteps: [
        { stepNo: 1, roleCode: 'dept_manager' },
        { stepNo: 2, roleCode: 'cfo' },
      ],
      steps: [
        { step_no: 1, revision: 1, decision: 'approved', assignee_name: signerName, decided_at: '2026-12-13T10:00:00.000Z', signed: true },
        { step_no: 2, revision: 1, decision: 'approved', assignee_name: 'Omar Finance', decided_at: '2026-12-13T11:00:00.000Z', signed: true },
      ],
      signatures: [
        { stepNo: 1, revision: 1, signerName, signerPublicId: 'FL-7', signerRoleCode: 'dept_manager', dataUrl: PNG_DATA_URL },
        { stepNo: 2, revision: 1, signerName: 'Omar Finance', signerPublicId: 'FL-9', signerRoleCode: 'cfo', dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAAB' },
      ],
      signaturePlacements: [{ subjectKind: 'role', roleCode: 'dept_manager', userId: null, anchor: 'reviewed_by' }],
    });

  it('prints the signer name at the role anchor, and the other role elsewhere', () => {
    const html = renderVoucherHtml(twoSigners('Dina Department Manager'), 'en', 'https://flow.example/documents/1');
    const row = html.slice(html.indexOf('<th>Reviewed by</th>'), html.indexOf('</tr>', html.indexOf('<th>Reviewed by</th>')));
    expect(row).toContain('class="sigbox sigbox--placed"');
    expect(row).toContain('<figcaption>Dina Department Manager · FL-7</figcaption>');
    expect(row).not.toContain('Omar Finance');
  });

  it('prints the next holder of the same role in the same place', () => {
    const html = renderVoucherHtml(twoSigners('Hany Department Manager'), 'en', 'https://flow.example/documents/1');
    const row = html.slice(html.indexOf('<th>Reviewed by</th>'), html.indexOf('</tr>', html.indexOf('<th>Reviewed by</th>')));
    expect(row).toContain('<figcaption>Hany Department Manager · FL-7</figcaption>');
    expect(html).not.toContain('Dina Department Manager');
  });
});
