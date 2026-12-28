/**
 * The paper payload an email may carry: only the type's own form fields,
 * matched case/underscore-insensitively (`payment method:` reaches
 * `paymentMethod`). The email metadata and any other body line stay out —
 * the form schema is strict, so carrying them refused every email paper
 * for a type with required fields.
 */
export function emailPayloadForForm(
  payload: { [key: string]: unknown },
  fieldKeys: readonly string[],
): { [key: string]: unknown } {
  const norm = (key: string) => key.toLowerCase().replace(/[\s_-]+/g, '');
  const byNorm = new Map(fieldKeys.map((key) => [norm(key), key]));
  const out: { [key: string]: unknown } = {};
  for (const [key, value] of Object.entries(payload)) {
    const field = byNorm.get(norm(key));
    if (field && !(field in out)) out[field] = value;
  }
  return out;
}
