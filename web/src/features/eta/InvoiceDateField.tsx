import { useTranslation } from 'react-i18next';
import { Input } from '../../design-system/components';
import { appLocale } from '../../shared/format';

/**
 * The invoice date, as a native date field that declares the app's own locale.
 *
 * A native date input writes its placeholder from the element's own `lang`, not from the page, so
 * without one a field lets the browser draw its own placeholder, which is how mm/dd/yyyy appeared on
 * an Arabic screen. The element declares the app's own locale (ar-EG or en-GB, from shared/format, the
 * same shapes the rest of the product formats with) and reads left to right, because its value is a
 * machine date.
 */
export function InvoiceDateField({ label, value, onChange, disabled, error }: { label: string; value: string; onChange: (value: string) => void; disabled?: boolean; error?: string | undefined }) {
  const { i18n } = useTranslation();
  return (
    <Input
      label={label}
      type="date"
      lang={appLocale(i18n.language)}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      dir="ltr"
      error={error}
    />
  );
}
