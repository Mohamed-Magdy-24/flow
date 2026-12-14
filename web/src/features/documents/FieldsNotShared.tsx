import { useTranslation } from 'react-i18next';

/**
 * The line under a paper's fields that says which of them were not shared with this reader, by name.
 *
 * A field a rule hides is absent from the paper, and an absent field reads exactly like a field
 * nobody ever filled in. This line is the difference between "we do not have it" and "you may not
 * see it". A paper with nothing withheld shows no line at all, not an empty one.
 */
export function FieldsNotShared({ names }: { names: string[] }) {
  const { t, i18n } = useTranslation();
  if (names.length === 0) return null;
  // Arabic lists are joined with the Arabic comma; a Latin comma inside an Arabic sentence reads as a
  // sentence that was assembled rather than written.
  const separator = i18n.language === 'ar' ? '، ' : ', ';
  return (
    <p className="detail-withheld" style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)', marginTop: 'var(--space-3)' }}>
      {t('detail.fieldsNotShared', { fields: names.join(separator) })}
    </p>
  );
}
