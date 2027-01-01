import { useTranslation } from 'react-i18next';
import { ApiError } from '../api/client';
import { formatFigure } from '../format';

/** Maps API error codes to translated text. The server never sends user-facing strings. */
export function useApiError() {
  const { t, i18n } = useTranslation();
  return (err: unknown): string => {
    if (err instanceof ApiError) {
      // A refusal that names its reason shows the reason; the code-level message is the fallback.
      const reason = [err.fields?.reason ?? '', ...Object.values(err.fields ?? {})].find((code) => i18n.exists(`errors.detail.${code}`));
      // The refusal's own figures travel with it, so the sentence says which budget, what it had left
      // and what the paper asked for, in the reader's language. A money figure is written the way the
      // field beside it writes the same number, or the person has to decide which one is the real one.
      if (reason) return t(`errors.detail.${reason}`, figures(err.fields ?? {}, i18n.language));
      const key = `errors.${err.code}`;
      return t(key, { defaultValue: t('errors.unknown') });
    }
    return t('errors.unknown');
  };
}

/**
 * The reason a field was refused, in the reader's words. The server sends a code, never a sentence:
 * a name with a digit says so, an address off the company domain says so, and only a reason this
 * app does not know falls back to the general one.
 */
export const FIELD_REASONS: { readonly [code: string]: string } = {
  required: 'errors.field.required',
  invalid_type: 'errors.field.required',
  length: 'errors.field.length',
  too_small: 'errors.field.length',
  too_big: 'errors.field.length',
  name_empty: 'errors.field.required',
  name_digits: 'errors.field.noDigits',
  name_too_long: 'errors.field.length',
  name_control: 'errors.field.noControl',
  email_shape: 'errors.field.emailShape',
  email_domain: 'errors.field.emailDomain',
  number_empty: 'errors.field.required',
  number_letters: 'errors.field.noLetters',
  number_format: 'errors.field.numberFormat',
  invalid_string: 'errors.field.invalid',
  invalid_format: 'errors.field.invalid',
  // zod's own names for "not one of the listed values", "not one of these shapes" and "this key is
  // not part of the request": each says what is wrong instead of "this value is not valid".
  invalid_value: 'errors.field.invalidChoice',
  invalid_union: 'errors.field.invalidChoice',
  unrecognized_key: 'errors.field.unknownField',
  unrecognized_keys: 'errors.field.unknownField',
  // Raised by the database itself and described by the handler: a value somebody else already uses,
  // and a reference that points at nothing.
  // An outbound address our own rule refused: each cause says what to change about the address.
  outbound_not_url: 'errors.field.addressShape',
  outbound_scheme: 'errors.field.addressScheme',
  outbound_credentials: 'errors.field.addressCredentials',
  outbound_metadata: 'errors.field.addressMetadata',
  duplicate: 'errors.field.duplicate',
  unknown_reference: 'errors.field.unknownReference',
};

export function useFieldErrors() {
  const { t } = useTranslation();
  return (err: unknown): {[key: string]: string} => {
    if (!(err instanceof ApiError) || !err.fields) return {};
    const out: {[key: string]: string} = {};
    for (const [field, code] of Object.entries(err.fields)) {
      out[field] = t(FIELD_REASONS[code] ?? 'errors.field.invalid');
    }
    return out;
  };
}

/** The refusal's facts, with its money figures grouped in the reader's locale. */
function figures(fields: {[key: string]: string}, language: string): {[key: string]: string} {
  const out: {[key: string]: string} = { ...fields };
  for (const key of ['amount', 'remaining'] as const) {
    const value = out[key];
    if (value !== undefined && value.trim() !== '' && Number.isFinite(Number(value))) out[key] = formatFigure(value, language);
  }
  return out;
}
