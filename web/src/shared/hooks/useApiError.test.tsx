import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../i18n';
import { ApiError } from '../api/client';
import { useApiError } from './useApiError';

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

  it('falls back to a sentence, never a code, when the reason has no text of its own', async () => {
    await i18n.changeLanguage('en');
    const { result } = renderHook(() => useApiError(), { wrapper: wrap() });
    expect(result.current(new ApiError(403, 'forbidden'))).toBe(i18n.t('errors.forbidden'));
    expect(result.current(new Error('boom'))).toBe(i18n.t('errors.unknown'));
  });
});
