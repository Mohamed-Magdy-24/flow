import { describe, expect, it } from 'vitest';
import { DocumentStatus } from '../api/types';
import { renderHook } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../i18n';
import { ApiError } from '../api/client';
import { useApiError, useFieldErrors } from './useApiError';
import { formatFigure } from '../format';

/**
 * Every refusal a person meets has to be something they can act on, in their own language: the
 * server names a reason code and the screen says what to do about it. A bare code is never shown.
 */
const wrap = () =>
  function Wrapper({ children }: { children: React.ReactNode }) {
    return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
  };

describe('a refusal reads as something a person can act on', () => {
  it('shows the reason the server named, in English', async () => {
    await i18n.changeLanguage('en');
    const { result } = renderHook(() => useApiError(), { wrapper: wrap() });
    const message = result.current(new ApiError(422, 'validation_failed', { step: 'no_holder' }));
    expect(message).toBe(i18n.t('errors.detail.no_holder'));
    expect(message.toLowerCase()).toContain('department manager');
    expect(message).not.toContain('no_holder');
  });

  it('shows the same reason in Arabic', async () => {
    await i18n.changeLanguage('ar');
    const { result } = renderHook(() => useApiError(), { wrapper: wrap() });
    const message = result.current(new ApiError(422, 'validation_failed', { nodes: 'no_approval' }));
    expect(message).toBe(i18n.t('errors.detail.no_approval'));
    expect(message).not.toContain('no_approval');
    expect(/[\u0600-\u06FF]/.test(message)).toBe(true);
  });

  it('says a role went to someone else, not that the document changed elsewhere', async () => {
    // The cause was a claim race. "This document changed while you were looking at it" sent the person
    // looking for a second editor who did not exist, and re-ticking the same role hit the same wall.
    await i18n.changeLanguage('en');
    const en = renderHook(() => useApiError(), { wrapper: wrap() });
    const english = en.result.current(new ApiError(409, 'conflict', { roleCode: 'role_taken' }));
    expect(english).toBe(i18n.t('errors.detail.role_taken'));
    expect(english.toLowerCase()).toContain('claimed by someone else');
    expect(english.toLowerCase()).not.toContain('changed while you were looking');
    await i18n.changeLanguage('ar');
    const ar = renderHook(() => useApiError(), { wrapper: wrap() });
    const arabic = ar.result.current(new ApiError(409, 'conflict', { roleCode: 'role_taken' }));
    expect(arabic).toBe(i18n.t('errors.detail.role_taken'));
    expect(arabic).not.toContain('role_taken');
    expect(/[\u0600-\u06FF]/.test(arabic)).toBe(true);
  });

  it('says why the access screen refused a role, instead of "some values are not valid"', async () => {
    // The server refuses with { roleCodes: 'forbidden' }. That code had no text, so the dialog
    // showed the generic sentence and the person was left to guess which value was wrong.
    await i18n.changeLanguage('en');
    const { result } = renderHook(() => useApiError(), { wrapper: wrap() });
    const message = result.current(new ApiError(422, 'validation_failed', { roleCodes: 'forbidden' }));
    expect(message).toBe(i18n.t('errors.detail.forbidden'));
    expect(message).not.toBe(i18n.t('errors.validation_failed'));

    await i18n.changeLanguage('ar');
    const arabic = result.current(new ApiError(422, 'validation_failed', { roleCodes: 'forbidden' }));
    expect(arabic).toBe(i18n.t('errors.detail.forbidden'));
    expect(/[\u0600-\u06FF]/.test(arabic)).toBe(true);
  });

  it('names the parent paper that is holding a submission up, instead of saying the person may not submit', async () => {
    // The refusal is a 403 that carries the parent's number and state. Mapped to errors.forbidden it told
    // someone they lacked a permission they already had, and sent them to ask for it.
    await i18n.changeLanguage('en');
    const { result } = renderHook(() => useApiError(), { wrapper: wrap() });
    const refusal = { link: 'linked_parent_not_approved', parentNumber: 'PR-BNF-2026-00003', parentStatus: DocumentStatus.InReview };
    const message = result.current(new ApiError(403, 'forbidden', refusal));
    expect(message).toBe(i18n.t('errors.detail.linked_parent_not_approved', refusal));
    expect(message).toContain('PR-BNF-2026-00003');
    expect(message).not.toBe(i18n.t('errors.forbidden'));

    await i18n.changeLanguage('ar');
    const arabic = result.current(new ApiError(403, 'forbidden', refusal));
    expect(arabic).toContain('PR-BNF-2026-00003');
    expect(arabic).not.toBe(i18n.t('errors.forbidden'));
    expect(/[\u0600-\u06FF]/.test(arabic)).toBe(true);
  });

  it('writes the money in a budget refusal the way the field beside it writes the same figure', async () => {
    // The refusal carries the server's stored figures (5000.00, 100.00). A sentence that says 5000.00
    // while the Amount field says 5,000.00 makes the person decide which number is the real one.
    const fields = { budget: 'over_budget', amount: '5000.00', remaining: '100.00', currency: 'EGP', budgetType: 'CDV', budgetTypeNameEn: 'Cash Disbursement Voucher', budgetTypeNameAr: 'إذن صرف نقدية', budgetDepartmentEn: 'Production', budgetDepartmentAr: 'الإنتاج', budgetYear: '2026' };
    await i18n.changeLanguage('en');
    const { result } = renderHook(() => useApiError(), { wrapper: wrap() });
    const message = result.current(new ApiError(422, 'validation_failed', fields));
    expect(message).toContain('5,000.00');
    expect(message).toContain('100.00');
    expect(message).toContain('EGP');
    expect(message).not.toContain('5000.00');
    expect(message).toContain('Cash Disbursement Voucher');

    await i18n.changeLanguage('ar');
    const arabic = result.current(new ApiError(422, 'validation_failed', fields));
    expect(arabic).toContain(formatFigure('5000.00', 'ar'));
    expect(arabic).toContain('إذن صرف نقدية');
    expect(arabic).not.toContain('5000.00');
  });

  it('falls back to a sentence, never a code, when the reason has no text of its own', async () => {
    await i18n.changeLanguage('en');
    const { result } = renderHook(() => useApiError(), { wrapper: wrap() });
    expect(result.current(new ApiError(403, 'forbidden'))).toBe(i18n.t('errors.forbidden'));
    expect(result.current(new Error('boom'))).toBe(i18n.t('errors.unknown'));
  });
});

describe('a stage refusal says which case it is', () => {
  it('names the rule and the amount when a rule blocked the only holder', async () => {
    await i18n.changeLanguage('en');
    const { result } = renderHook(() => useApiError(), { wrapper: wrap() });
    const message = result.current(new ApiError(422, 'validation_failed', {
      step: 'no_holder',
      stage: '2',
      rule: 'Purchases above 500 need finance',
      reason: 'holder_rule_amount',
      amount: '600.00',
    }));
    expect(message).toBe(i18n.t('errors.detail.holder_rule_amount', {
      stage: '2',
      rule: 'Purchases above 500 need finance',
      amount: formatFigure('600.00', 'en'),
    }));
    expect(message).toContain('Purchases above 500 need finance');
    expect(message).toContain(formatFigure('600.00', 'en'));
    // The old copy sent the reader to set a manager who was already set.
    expect(message.toLowerCase()).not.toContain('department');
    expect(message).not.toContain('{');
  });

  it('says the department has no manager when that is what stopped the stage', async () => {
    await i18n.changeLanguage('en');
    const { result } = renderHook(() => useApiError(), { wrapper: wrap() });
    const message = result.current(new ApiError(422, 'validation_failed', { step: 'no_holder', stage: '2', reason: 'manager_unset' }));
    expect(message).toBe(i18n.t('errors.detail.manager_unset', { stage: '2' }));
    expect(message.toLowerCase()).toContain('no manager');
    expect(message).not.toContain('no_holder');

    await i18n.changeLanguage('ar');
    const arabic = result.current(new ApiError(422, 'validation_failed', { step: 'no_holder', stage: '2', reason: 'manager_unset' }));
    expect(arabic).toBe(i18n.t('errors.detail.manager_unset', { stage: '2' }));
    expect(/[\u0600-\u06FF]/.test(arabic)).toBe(true);
  });
});

describe('a field refusal names the field rule that refused it', () => {
  it('says a name carries no digits, in both languages', async () => {
    await i18n.changeLanguage('en');
    const en = renderHook(() => useFieldErrors(), { wrapper: wrap() });
    const english = en.result.current(new ApiError(422, 'validation_failed', { fullName: 'name_digits', email: 'email_domain' }));
    expect(english.fullName).toBe(i18n.t('errors.field.noDigits'));
    expect(english.fullName!.toLowerCase()).toContain('no digits');
    expect(english.email).toBe(i18n.t('errors.field.emailDomain'));
    expect(english.email!).toContain('@flow');
    await i18n.changeLanguage('ar');
    const ar = renderHook(() => useFieldErrors(), { wrapper: wrap() });
    const arabic = ar.result.current(new ApiError(422, 'validation_failed', { fullName: 'name_digits' }));
    expect(arabic.fullName).toBe(i18n.t('errors.field.noDigits'));
    expect(/[\u0600-\u06FF]/.test(arabic.fullName!)).toBe(true);
  });

  it('says a number carries no letters, and keeps a general reason for an unknown one', async () => {
    await i18n.changeLanguage('en');
    const { result } = renderHook(() => useFieldErrors(), { wrapper: wrap() });
    const fields = result.current(new ApiError(422, 'validation_failed', { amount: 'number_letters', other: 'something_new' }));
    expect(fields.amount).toBe(i18n.t('errors.field.noLetters'));
    expect(fields.other).toBe(i18n.t('errors.field.invalid'));
  });
});
