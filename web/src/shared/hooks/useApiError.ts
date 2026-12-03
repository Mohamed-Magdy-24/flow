import { useTranslation } from 'react-i18next';
import { ApiError } from '../api/client';

/** Maps API error codes to translated text. The server never sends user-facing strings. */
export function useApiError() {
  const { t } = useTranslation();
  return (err: unknown): string => {
    if (err instanceof ApiError) {
      const key = `errors.${err.code}`;
      return t(key, { defaultValue: t('errors.unknown') });
    }
    return t('errors.unknown');
  };
}

export function useFieldErrors() {
  const { t } = useTranslation();
  return (err: unknown): Record<string, string> => {
    if (!(err instanceof ApiError) || !err.fields) return {};
    const out: Record<string, string> = {};
    for (const [field, code] of Object.entries(err.fields)) {
      out[field] = code === 'invalid_type' || code === 'required' ? t('errors.field.required') : code === 'length' ? t('errors.field.length') : t('errors.field.invalid');
    }
    return out;
  };
}
