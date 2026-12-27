import { describe, expect, it } from 'vitest';
import { approvalFieldsSchema, invalidApprovalField } from '../../../src/domain/approval-fields.js';
import { qrPayload } from '../../../src/domain/eta/qr.js';
import { buildPayloadValidator, labelKeyOf, optionName, type FormSchema } from '../../../src/domain/form-schema.js';
import { backoffSeconds, givesUpAfter, MAX_ATTEMPTS } from '../../../src/domain/integration-retry.js';
import { attachmentSlotsSchema, invalidPlacementAnchor, missingRequiredSlots, placementAnchorFor, readAttachmentSlots, readSignaturePlacements, signaturePlacementSchema, type SignaturePlacement } from '../../../src/domain/paper-form.js';
import { findReferenceField, isReferenceField, referenceFields } from '../../../src/domain/reference-fields.js';
import { claimScopeFor, isClaimedScope, roleTakenError, SETUP_CODE_ROLE } from '../../../src/domain/role-claims.js';
import { AppError } from '../../../src/shared/errors.js';

describe('the small domain vocabularies', () => {
it('retries on the one schedule, clamped at both ends', () => {
    expect(MAX_ATTEMPTS).toBe(5);
    expect([1, 2, 3, 4, 5].map(backoffSeconds)).toEqual([30, 120, 600, 1800, 3600]);
    expect(backoffSeconds(0)).toBe(30);
    expect(backoffSeconds(-3)).toBe(30);
    expect(backoffSeconds(6)).toBe(3600);
    expect(backoffSeconds(100)).toBe(3600);
    expect(givesUpAfter(0)).toBe(false);
    expect(givesUpAfter(4)).toBe(false);
    expect(givesUpAfter(5)).toBe(true);
    expect(givesUpAfter(9)).toBe(true);
  });
it('claims a critical role at its scope, or says what is missing', () => {
    expect(claimScopeFor('global', {})).toEqual({});
    expect(claimScopeFor('factory', { siteId: 'site-1' })).toEqual({ siteId: 'site-1' });
    expect(claimScopeFor('department', { departmentId: 'dept-1' })).toEqual({ departmentId: 'dept-1' });
    expect(claimScopeFor('none', { siteId: 'site-1' })).toBeNull();
    expect(() => claimScopeFor('factory', {})).toThrow(AppError);
    expect(() => claimScopeFor('factory', { departmentId: 'dept-1' })).toThrow(/Pick a factory/);
    expect(() => claimScopeFor('department', { siteId: 'site-1' })).toThrow(/Pick a department/);
    expect(isClaimedScope('none')).toBe(false);
    expect(isClaimedScope('global')).toBe(true);
    expect(isClaimedScope('factory')).toBe(true);
    expect(SETUP_CODE_ROLE).toBe('administrator');
    const taken = roleTakenError();
    expect(taken.code).toBe('conflict');
    expect(taken.httpStatus).toBe(409);
    expect(taken.fields).toEqual({ roleCode: 'role_taken' });
  });
it('approval fields: defaults and form fields allowed, reference fields not', () => {
    const fields = [{ key: 'payee' }, { key: 'erp_code', reference: true }, { key: 'note', reference: false }];
    expect(invalidApprovalField(['amount', 'currency', 'summary', 'payee', 'note'], fields)).toBeUndefined();
    expect(invalidApprovalField(['erp_code'], fields)).toBe('erp_code');
    expect(invalidApprovalField(['payee', 'invented', 'also_bad'], fields)).toBe('invented');
    expect(invalidApprovalField([], fields)).toBeUndefined();
    expect(approvalFieldsSchema.safeParse([' amount ', 'payee']).success).toBe(true);
    expect(approvalFieldsSchema.safeParse(['amount', 'amount']).success).toBe(false);
    expect(approvalFieldsSchema.safeParse(['']).success).toBe(false);
    expect(approvalFieldsSchema.safeParse(['x'.repeat(41)]).success).toBe(false);
    expect(approvalFieldsSchema.safeParse(Array.from({ length: 34 }, (_, i) => `f${i}`)).success).toBe(false);
  });
it('reference fields are the externally writable ones, in type order', () => {
    const schema = {
      amountRequired: false,
      fields: [
        { key: 'payee', type: 'text', required: true, labelKey: 'custom.payee' },
        { key: 'erp_code', type: 'text', required: false, labelKey: 'custom.erp_code', reference: true },
        { key: 'nav_no', type: 'text', required: false, labelKey: 'custom.nav_no', reference: true },
      ],
    } as FormSchema;
    expect(isReferenceField({ reference: true })).toBe(true);
    expect(isReferenceField({ reference: false })).toBe(false);
    expect(isReferenceField({})).toBe(false);
    expect(referenceFields(schema).map((f) => f.key)).toEqual(['erp_code', 'nav_no']);
    expect(findReferenceField(schema, 'nav_no')?.key).toBe('nav_no');
    expect(findReferenceField(schema, 'payee')).toBeNull();
    expect(findReferenceField(schema, 'missing')).toBeNull();
    expect(referenceFields({ amountRequired: false } as FormSchema)).toEqual([]);
  });
it('attachment slots read defensively and name the required ones still missing', () => {
    const slots = [
      { key: 'invoice', nameEn: 'Supplier invoice', nameAr: 'فاتورة', required: true },
      { key: 'delivery', nameEn: 'Delivery note', nameAr: 'إذن', required: false },
    ];
    expect(readAttachmentSlots(slots)).toEqual(slots);
    expect(readAttachmentSlots(null)).toEqual([]);
    expect(readAttachmentSlots(undefined)).toEqual([]);
    expect(readAttachmentSlots('garbage')).toEqual([]);
    expect(readAttachmentSlots([{ key: 'BAD KEY' }])).toEqual([]);
    expect(attachmentSlotsSchema.parse([{ key: 'invoice', nameEn: 'Invoice', nameAr: 'فاتورة' }])[0]?.required).toBe(false);
    expect(attachmentSlotsSchema.safeParse([...slots, slots[0]]).success).toBe(false);
    expect(attachmentSlotsSchema.safeParse([{ ...slots[0], extra: 1 }]).success).toBe(false);
    expect(missingRequiredSlots(slots, []).map((s) => s.key)).toEqual(['invoice']);
    expect(missingRequiredSlots(slots, [null, 'delivery']).map((s) => s.key)).toEqual(['invoice']);
    expect(missingRequiredSlots(slots, ['invoice'])).toEqual([]);
  });
it('signature placements: subject shape, anchors and the person-beats-role rule', () => {
    expect(signaturePlacementSchema.safeParse({ subjectKind: 'role', roleCode: 'cfo', anchor: 'footer' }).success).toBe(true);
    expect(
      signaturePlacementSchema.safeParse({ subjectKind: 'person', userId: '11111111-1111-4111-8111-111111111111', anchor: 'amount' }).success,
    ).toBe(true);
    expect(signaturePlacementSchema.safeParse({ subjectKind: 'role', userId: '11111111-1111-4111-8111-111111111111', anchor: 'footer' }).success).toBe(false);
    expect(signaturePlacementSchema.safeParse({ subjectKind: 'person', roleCode: 'cfo', anchor: 'footer' }).success).toBe(false);
    expect(signaturePlacementSchema.safeParse({ subjectKind: 'person', userId: 'not-a-uuid', anchor: 'footer' }).success).toBe(false);
    expect(readSignaturePlacements(null)).toEqual([]);
    expect(readSignaturePlacements([{ subjectKind: 'role' }])).toEqual([]);

    const placements: SignaturePlacement[] = [
      { subjectKind: 'role', roleCode: 'cfo', userId: null, anchor: 'footer' },
      { subjectKind: 'person', roleCode: null, userId: 'user-1', anchor: 'amount' },
    ];
    expect(invalidPlacementAnchor(placements, [{ key: 'amount' }])).toBeUndefined();
    expect(invalidPlacementAnchor(placements, [{ key: 'payee' }])).toBe('amount');
    expect(invalidPlacementAnchor([{ ...placements[0]!, anchor: 'header' }], [])).toBeUndefined();
    expect(placementAnchorFor(placements, { userId: 'user-1', roleCode: 'cfo' })).toBe('amount');
    expect(placementAnchorFor(placements, { userId: 'user-2', roleCode: 'cfo' })).toBe('footer');
    expect(placementAnchorFor(placements, { userId: null, roleCode: null })).toBe('approvals');
    expect(placementAnchorFor([], { userId: 'user-1', roleCode: 'cfo' })).toBe('approvals');
  });
it('the ETA QR payload says why it is pending, then fills the template', () => {
    expect(qrPayload({ etaUuid: null, longId: null, template: 'https://eta.example/{uuid}' })).toMatchObject({
      status: 'pending',
      code: 'awaiting-eta-uuid',
    });
    expect(qrPayload({ etaUuid: '', longId: 'L1', template: 'https://eta.example/{uuid}' })).toMatchObject({ code: 'awaiting-eta-uuid' });
    expect(qrPayload({ etaUuid: 'U1', longId: 'L1', template: null })).toMatchObject({ code: 'no-template' });
    expect(qrPayload({ etaUuid: 'U1', longId: 'L1', template: '   ' })).toMatchObject({ code: 'no-template' });
    expect(qrPayload({ etaUuid: 'U1', longId: 'L1', template: 'https://eta.example/verify' })).toMatchObject({ code: 'template-invalid' });
    expect(qrPayload({ etaUuid: 'U1', longId: null, template: 'https://eta.example/{uuid}/{longId}' })).toMatchObject({
      code: 'awaiting-long-id',
    });
    expect(qrPayload({ etaUuid: 'U 1/2', longId: null, template: ' https://eta.example/{uuid}?again={uuid} ' })).toEqual({
      status: 'ready',
      value: 'https://eta.example/U%201%2F2?again=U%201%2F2',
      encoding: 'url',
    });
    expect(qrPayload({ etaUuid: 'U1', longId: 'L&1', template: 'https://eta.example/{uuid}/{longId}' })).toMatchObject({
      status: 'ready',
      value: 'https://eta.example/U1/L%261',
    });
  });
it('form payload validation by field type, reference fields excluded, strict keys', () => {
    const schema = {
      amountRequired: true,
      fields: [
        { key: 'payee', type: 'text', required: true, labelKey: 'custom.payee', maxLength: 5 },
        { key: 'qty', type: 'number', required: false, labelKey: 'custom.qty' },
        { key: 'due', type: 'date', required: false, labelKey: 'custom.due' },
        { key: 'method', type: 'select', required: false, labelKey: 'custom.method', options: ['cash', 'cheque'] },
        { key: 'free', type: 'select', required: false, labelKey: 'custom.free' },
        { key: 'note', type: 'longtext', required: false, labelKey: 'custom.note' },
        { key: 'erp_code', type: 'text', required: true, labelKey: 'custom.erp_code', reference: true },
      ],
    } as FormSchema;
    const validator = buildPayloadValidator(schema);
    expect(validator.safeParse({ payee: 'Acme' }).success).toBe(true);
    expect(validator.safeParse({}).success).toBe(false);
    expect(validator.safeParse({ payee: 'TooLongName' }).success).toBe(false);
    expect(validator.safeParse({ payee: 'Acme', qty: '3' }).success).toBe(false);
    expect(validator.safeParse({ payee: 'Acme', qty: Number.POSITIVE_INFINITY }).success).toBe(false);
    expect(validator.safeParse({ payee: 'Acme', due: '10/12/2026' }).success).toBe(false);
    expect(validator.safeParse({ payee: 'Acme', due: '2026-12-10' }).success).toBe(true);
    expect(validator.safeParse({ payee: 'Acme', method: 'transfer' }).success).toBe(false);
    expect(validator.safeParse({ payee: 'Acme', method: 'cash', free: 'anything' }).success).toBe(true);
    expect(validator.safeParse({ payee: 'Acme', erp_code: 'X1' }).success).toBe(false);
    expect(validator.safeParse({ payee: 'Acme', invented: 1 }).success).toBe(false);
    expect(labelKeyOf({ key: 'payee' })).toBe('custom.payee');
    expect(labelKeyOf({ key: 'payee', labelKey: 'paper.payee' })).toBe('paper.payee');
    expect(optionName('cash', 'en')).toBe('Cash');
    expect(optionName('cash', 'ar')).toBe('نقدًا');
    expect(optionName('card', 'en')).toBeNull();
  });
});
