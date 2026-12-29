import { useRef, type ChangeEvent } from 'react';
import { useViewModelState } from './hooks/useViewModelState';
import { CalendarClock } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/**
 * A day and a time the reader can see, type or pick.
 *
 * The same defect as `DateField` and the same fix: a native `<input type="datetime-local">` draws its
 * placeholder from the browser's UI locale, so an Arabic dialog shows `mm/dd/yyyy · --:--` in English
 * whatever the page says. The visible field is therefore ours - dd/mm/yyyy hh:mm, padded, Latin digits
 * in both languages, day first - and the native input stays, visually hidden, because
 * it is the picker. The value on the wire is the browser's own `YYYY-MM-DDTHH:mm`.
 *
 * Kept separate from `DateField` rather than bolted onto it: a calendar day and an instant are different
 * values, and a component that carries both invites the day to be shifted by a timezone.
 */

/** Arabic-Indic digits as the reader types them on an Arabic keyboard. */
const toAsciiDigits = (s: string): string => s.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => {
  const code = d.charCodeAt(0);
  const base = code >= 0x06f0 ? 0x06f0 : 0x0660;
  return String(code - base);
});

const pad2 = (n: number): string => String(n).padStart(2, '0');

/**
 * A typed day and time as `YYYY-MM-DDTHH:mm`, or null while it is not one.
 *
 * Day first in both languages, as the rest of the product reads dates. The time is 24-hour on the wire
 * and typed as 24-hour; the reader sees the same string they typed until they leave the field.
 */
export function isoFromTypedDateTime(text: string): string | null {
  const cleaned = toAsciiDigits(text).trim().replace(/[.\-\s\u060c,]+/g, '/').replace(/:\//g, ':');
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\/(\d{1,2}):(\d{2})$/.exec(cleaned);
  if (!m) return null;
  const [, d, mo, y, h, mi] = m;
  const day = Number(d);
  const month = Number(mo);
  const year = Number(y);
  const hour = Number(h);
  const minute = Number(mi);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  // 31/02 is not a day, and a field must not invent one.
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null;
  return `${year}-${pad2(month)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}`;
}

/** An ISO instant as `dd/mm/yyyy hh:mm`, padded. Latin digits in Arabic too: one numeral system. */
export function dateTimeDisplay(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso);
  if (!m) return iso;
  const [, year, month, day, hour, minute] = m;
  return `${day}/${month}/${year} ${hour}:${minute}`;
}

export function DateTimeField({
  label,
  value,
  onChange,
  error,
  hint,
  disabled,
  name,
  required,
  optional,
}: {
  label: string;
  /** An ISO instant (`YYYY-MM-DDTHH:mm`), or an empty string when nothing is chosen yet. */
  value: string;
  onChange: (iso: string) => void;
  error?: string | undefined;
  hint?: string | undefined;
  disabled?: boolean | undefined;
  name?: string | undefined;
  /** An instant the form cannot be saved without; marked and announced like any other field. */
  required?: boolean | undefined;
  /** An instant that may stay empty; labelled optional in words. */
  optional?: boolean | undefined;
}) {
  const { t } = useTranslation();
  const nativeRef = useRef<HTMLInputElement>(null);
  const { state, setter } = useViewModelState({ typed: null as string | null });
  const { typed } = state; const setTyped = setter('typed');
  const formatted = value ? dateTimeDisplay(value) : '';
  const shown = typed ?? formatted;

  const commit = (text: string) => {
    const iso = isoFromTypedDateTime(text);
    if (iso) onChange(iso);
  };

  const onType = (e: ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    const iso = isoFromTypedDateTime(text);
    // A complete value commits as it is typed and is shown padded; anything else waits for blur, so half
    // a value never leaves the field and an incomplete one is never rewritten under the reader.
    // Arabic-Indic keystrokes are read as the numbers they are and written back in Latin: one numeral
    // system, and the field is where a person would otherwise watch the second one appear.
    setTyped(iso ? dateTimeDisplay(iso) : toAsciiDigits(text));
    if (iso) commit(text);
  };

  const openPicker = () => {
    const el = nativeRef.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
        return;
      } catch {
        // A browser that refuses showPicker falls through to the click, which opens it anyway.
      }
    }
    el.click();
  };

  return (
    <div className="field">
      <div className="field__head">
        <div className="field__labelgroup">
          <span className="field__label">{label}</span>
          {required && (
            <span className="field__required" aria-hidden="true">
              *
            </span>
          )}
          {required && <span className="field__sr-only">{t('common.required')}</span>}
        </div>
        {!required && optional && <span className="field__optional">{t('common.optional')}</span>}
      </div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <input
          className="field__control"
          value={shown}
          placeholder={t('date.timePlaceholder')}
          onFocus={() => setTyped(value ? formatted : '')}
          onChange={onType}
          onBlur={(e) => {
            commit(e.target.value);
            setTyped(null);
          }}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          dir="ltr"
          data-datetime-field="true"
          {...(name ? { name } : {})}
        />
        {/* The picker: hidden from the eye, still the browser's own calendar and clock, still ISO out. */}
        <input
          ref={nativeRef}
          type="datetime-local"
          style={{ width: 0, height: 0, padding: 0, border: 0, opacity: 0, position: 'absolute' }}
          value={value}
          onChange={(e) => {
            setTyped(null);
            onChange(e.target.value);
          }}
          tabIndex={-1}
          aria-hidden="true"
          disabled={disabled}
        />
        <button type="button" className="field__control" style={{ width: 'auto', padding: '0 10px' }} onClick={openPicker} disabled={disabled} aria-label={t('date.pickTime')} data-datetime-pick="true">
          <CalendarClock size={16} aria-hidden="true" />
        </button>
      </div>
      {error ? (
        <span className="field__error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="field__hint">{hint}</span>
      ) : null}
    </div>
  );
}
