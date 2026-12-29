import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { Eye, EyeOff } from 'lucide-react';
import { normalizeNumerals } from '../../../shared/numerals';
import { IconButton } from '../Button/Button';
import './Field.css';

interface FieldShellProps {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  /** The field must be filled. Marked with an asterisk and read out as required. */
  required?: boolean | undefined;
  /** The field may stay empty. Labelled optional in words, not by colour alone. */
  optional?: boolean | undefined;
  children: (props: {
    id: string;
    'aria-invalid': boolean;
    'aria-required'?: boolean;
    'aria-describedby'?: string;
  }) => ReactNode;
}

function FieldShell({ label, error, hint, required, optional, children }: FieldShellProps) {
  const { t } = useTranslation();
  const id = useId();
  const noteId = `${id}-note`;
  const optionalId = `${id}-optional`;
  // The label keeps its own words so its accessible name stays exactly the label; the asterisk is
  // decoration (aria-required says it in words) and "Optional" is a description the control points
  // at, so neither changes what a screen reader calls the field.
  const described = [error || hint ? noteId : null, !required && optional ? optionalId : null]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="field">
      <div className="field__head">
        <div className="field__labelgroup">
          <label className="field__label" htmlFor={id}>
            {label}
          </label>
          {required && (
            <span className="field__required" aria-hidden="true">
              *
            </span>
          )}
        </div>
        {!required && optional && (
          <span className="field__optional" id={optionalId}>
            {t('common.optional')}
          </span>
        )}
      </div>
      {children({
        id,
        'aria-invalid': Boolean(error),
        ...(required ? { 'aria-required': true } : {}),
        ...(described ? { 'aria-describedby': described } : {}),
      })}
      {error ? (
        <span id={noteId} className="field__error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span id={noteId} className="field__hint">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

type Common = {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  /** Marked with an asterisk and announced as required. */
  required?: boolean | undefined;
  /** Labelled optional in words; ignored when the field is required. */
  optional?: boolean | undefined;
};

export function Input({ label, error, hint, required, optional, onChange, onFocus, inputMode, enterKeyHint, ...rest }: Common & InputHTMLAttributes<HTMLInputElement>) {
  // A figure field accepts Arabic-Indic digits (١٢٣٫٤٥) and stores the Latin
  // form, so the keyboard's numeral system never makes a valid amount look
  // invalid. The keyboard's action key says Next (the bar above the keyboard
  // does the moving), and a focused field scrolls clear of the keyboard on a
  // small screen instead of hiding behind it.
  const numeric = inputMode === 'decimal' || inputMode === 'numeric';
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} optional={optional}>
      {(a) => (
        <input
          className="field__control"
          {...a}
          {...rest}
          inputMode={inputMode}
          enterKeyHint={enterKeyHint ?? 'next'}
          onChange={(e) => {
            if (numeric) e.target.value = normalizeNumerals(e.target.value);
            onChange?.(e);
          }}
          onFocus={(e) => {
            onFocus?.(e);
            if (typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 900px)').matches) {
              e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' });
            }
          }}
        />
      )}
    </FieldShell>
  );
}

interface PasswordInputProps extends Common, Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  showLabel: string;
  hideLabel: string;
}

/** Password input with a show/hide button at the logical end. Starts hidden; the labels come from the caller's translations. */
export function PasswordInput({ label, error, hint, required, optional, showLabel, hideLabel, ...rest }: PasswordInputProps) {
  const { state, setter } = useViewModelState({ visible: false });
  const { visible } = state; const setVisible = setter('visible');
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} optional={optional}>
      {(a) => (
        <div className="field__affix">
          <input className="field__control field__control--affix" {...a} {...rest} type={visible ? 'text' : 'password'} />
          <IconButton className="field__reveal" label={visible ? hideLabel : showLabel} aria-pressed={visible} onClick={() => setVisible((v) => !v)}>
            {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </IconButton>
        </div>
      )}
    </FieldShell>
  );
}

export function Textarea({ label, error, hint, required, optional, ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} optional={optional}>
      {(a) => <textarea className="field__control" {...a} {...rest} />}
    </FieldShell>
  );
}

export function Select({ label, error, hint, required, optional, children, ...rest }: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} optional={optional}>
      {(a) => (
        <select className="field__control" {...a} {...rest}>
          {children}
        </select>
      )}
    </FieldShell>
  );
}
