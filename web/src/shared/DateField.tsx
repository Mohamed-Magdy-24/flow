import { useRef, type ChangeEvent } from 'react';
import { useViewModelState } from './hooks/useViewModelState';
import { CalendarDays } from 'lucide-react';
import { useTranslation } from 'react-i18next';


/**
 * A calendar day the reader can see, type or pick.
 *
 * A native `<input type="date">` draws its placeholder from the browser's UI locale, not from the page:
 * measured in Chrome, four inputs on one page (lang ar-EG, en-GB, en-US and none) all drew mm/dd/yyyy,
 * and a value of 2026-09-12 showed as 12/09/2026 - the ninth of December or the twelfth of September,
 * depending on the reader. On an Arabic screen that is not a cosmetic problem for an invoice date.
 *
 * So the visible field is ours: text in the reader's own format through DateText, and a placeholder from
 * the dictionary rather than from the browser. The native input stays, visually hidden, because it is
 * the picker: the calendar button opens it, and a picked day still arrives as ISO.
 *
 * The value on the wire is an ISO calendar day (YYYY-MM-DD) whatever the reader typed or picked, so
 * nothing on the server side moves. A typed value is only emitted once it is a real day: the field keeps
 * the raw text while it is incomplete, and never invents a date out of an impossible one (31/02).
 */

/** Arabic-Indic digits as the reader types them on an Arabic keyboard. */
const ASCII_DIGITS = '0123456789';
const toAsciiDigits = (s: string): string =>
  s.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => {
    const code = d.charCodeAt(0);
    const base = code >= 0x06f0 ? 0x06f0 : 0x0660;
    return ASCII_DIGITS[code - base]!;
  });

/**
 * A day-first typed value as an ISO calendar day, or null while it is not one.
 * Day first in both languages: the convention the product reads dates by.
 */
export function isoFromTyped(text: string): string | null {
  const cleaned = toAsciiDigits(text).trim().replace(/[.\-\s]/g, '/');
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(cleaned);
  if (!m) return null;
  const [, d, mo, y] = m;
  const day = Number(d);
  const month = Number(mo);
  const year = Number(y);
  if (month < 1 || month > 12 || day < 1) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  // 31/02 rolls into March: a day that does not exist is not a date the reader typed.
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * The same day with two-digit day and month, in the product's one numeral system. The placeholder
 * promises dd/mm/yyyy, so a value of 12/9/2026 is shown as 12/09/2026: the field should look like the
 * thing it asked for. A value that is not a whole day is left exactly as typed.
 *
 * Latin digits in both languages, like every other date and amount in the product: a day typed on an
 * Arabic keyboard with Arabic-Indic digits is read as the day it is and then written back in Latin, so
 * the field and the paper it belongs to never show two systems.
 */
export function padDayFirst(text: string): string {
  const iso = isoFromTyped(text);
  if (!iso) return text;
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}

/** An ISO day as dd/mm/yyyy, padded. Latin digits in Arabic too: one numeral system for the product. */
export function dayFirstDisplay(iso: string): string {
  const [year, month, day] = iso.split('-');
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

export function DateField({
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
  /** An ISO calendar day, or an empty string when nothing is chosen yet. */
  value: string;
  onChange: (iso: string) => void;
  error?: string | undefined;
  hint?: string | undefined;
  disabled?: boolean | undefined;
  name?: string | undefined;
  /** A day the form cannot be saved without; marked and announced like any other field. */
  required?: boolean | undefined;
  /** A day that may stay empty; labelled optional in words. */
  optional?: boolean | undefined;
}) {
  const { t } = useTranslation();
  const nativeRef = useRef<HTMLInputElement>(null);
  // What the reader is typing, kept as typed until it is a whole day or they leave the field. While it is
  // null the field shows the chosen day in the reader's own format, not an ISO string.
  const { state, setter } = useViewModelState({ typed: null as string | null });
  const { typed } = state; const setTyped = setter('typed');
  // The field shows the day the way its placeholder promises - dd/mm/yyyy, padded, in Latin digits -
  // whether the day was typed or picked. A placeholder that says two digits and a field that shows one
  // is the field breaking its own promise.
  const formatted = value ? dayFirstDisplay(value) : '';
  const shown = typed ?? formatted;

  const commit = (text: string) => {
    const iso = isoFromTyped(text);
    if (iso) onChange(iso);
  };

  const onType = (e: ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    const iso = isoFromTyped(text);
    // A complete day commits as they type it and is shown padded; anything else waits for blur, so half a
    // date never leaves the field and an incomplete one is never rewritten under them. The digits do not
    // follow the keyboard: Arabic-Indic keystrokes from an Arabic keyboard are read as the numbers they are
    // and written back in Latin, because the product has one numeral system and the field is where a person
    // would otherwise see the second one appear under their own hands.
    setTyped(iso ? dayFirstDisplay(iso) : toAsciiDigits(text));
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
    <div className="field field--date">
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
          placeholder={t('date.placeholder')}
          onFocus={() => setTyped(value ? formatted : '')}
          onChange={onType}
          onBlur={(e) => {
            commit(e.target.value);
            setTyped(null);
          }}
          disabled={disabled}
          // The visible label is a span, so the field names itself for a screen reader and for
          // anything that looks the field up by its label.
          aria-label={label}
          aria-required={required === true ? true : undefined}
          aria-invalid={Boolean(error)}
          dir="ltr"
          data-date-field="true"
          {...(name ? { name } : {})}
        />
        {/* The picker: hidden from the eye, still the browser's own calendar, still ISO out. */}
        <input
          ref={nativeRef}
          type="date"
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
        <button type="button" className="field__control" style={{ width: 'auto', padding: '0 10px' }} onClick={openPicker} disabled={disabled} aria-label={t('date.pick')} data-date-pick="true">
          <CalendarDays size={16} aria-hidden="true" />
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
