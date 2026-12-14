import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { appLocale, formatDate, formatDateTime, formatDateTimeSeconds } from '../shared/format';

/**
 * A date, rendered so it reads the same way in both languages.
 *
 * Two things have to be true and neither implies the other. The *string* comes from the app's own
 * locale (ar-EG gives ١٤‏/١٢‏/٢٠٢٦ with Arabic-Indic digits, en-GB gives 14 Dec 2026, both day first).
 * The *run* is then laid out left to right inside the RTL line, because a neutral-separated numeric run
 * in an Arabic paragraph is reordered by the bidi algorithm: 14/12/2026 lays out as 2026/12/14 on
 * screen even though the string is day first.
 *
 * The date and the time wrap together as one isolated unit on purpose. Wrapping the date alone fixes
 * the digits and leaves the clock on the wrong side of it, which reads as fixed to whoever wrote it and
 * still fails on the screen.
 *
 * Direction is a property of this container, never of the string: the formatters keep producing plain
 * text for titles, payloads, tests and anything that copies it.
 */
const run: CSSProperties = { direction: 'ltr', unicodeBidi: 'isolate', whiteSpace: 'nowrap' };

/**
 * ar-EG separates the parts of a date with a right-to-left mark (U+200F). Inside the left-to-right run
 * that mark orders the groups right to left, so the screen shows ٢٠٢٦/١٢/٣١ for a string that reads
 * ٣١/١٢/٢٠٢٦: year first, the very reversal the run exists to prevent. The container already says which
 * way the run goes, so the marks are dropped instead of being left to fight it.
 */
const withoutBidiMarks = (text: string): string => text.replace(/[\u200E\u200F]/g, '');

export function DateText({ value, withTime = false, seconds = false, className }: { value: string | null | undefined; withTime?: boolean; seconds?: boolean; className?: string }) {
  const { i18n } = useTranslation();
  if (!value) return null;
  const locale = appLocale(i18n.language);
  const text = withoutBidiMarks(withTime ? (seconds ? formatDateTimeSeconds(value, locale) : formatDateTime(value, locale)) : formatDate(value, locale));
  return (
    <span className={className} dir="ltr" style={run} data-date-run="true">
      {text}
    </span>
  );
}

/**
 * A time of day on its own: the top bar clock. It has no date order to get wrong, but it has digits,
 * and a clock in Latin digits beside a date in Arabic-Indic ones is one screen showing two systems.
 */
export function TimeText({ value, className }: { value: string | null | undefined; className?: string }) {
  const { i18n } = useTranslation();
  if (!value) return null;
  const text = withoutBidiMarks(new Intl.DateTimeFormat(appLocale(i18n.language), { hour: 'numeric', minute: '2-digit' }).format(new Date(value)));
  return (
    <span className={className} dir="ltr" style={run} data-date-run="true">
      {text}
    </span>
  );
}

/**
 * A date-typed field value on a paper. The payload stores the raw string, which is why a paper showed
 * 2026-12-31 beside a formatted Created date on the same screen. A row cannot format a date it does not
 * know is a date, so this is used where the type's field list says the field is a date.
 */
export function DateFieldValue({ value, className }: { value: string | null | undefined; className?: string }) {
  if (!value) return null;
  // A date-typed field is a calendar day, not an instant, so the value goes through untouched: formatDate
  // pins a bare day to UTC rather than letting a timezone move it to the day before.
  return <DateText value={value} className={className} />;
}
