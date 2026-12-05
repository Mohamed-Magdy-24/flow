import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { IconButton } from '../Button/Button';
import './Field.css';

interface FieldShellProps {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode;
}

function FieldShell({ label, error, hint, children }: FieldShellProps) {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      {children({ id, 'aria-invalid': Boolean(error), ...(error || hint ? { 'aria-describedby': noteId } : {}) })}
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

type Common = { label: string; error?: string | undefined; hint?: string | undefined };

export function Input({ label, error, hint, ...rest }: Common & InputHTMLAttributes<HTMLInputElement>) {
  return <FieldShell label={label} error={error} hint={hint}>{(a) => <input className="field__control" {...a} {...rest} />}</FieldShell>;
}

interface PasswordInputProps extends Common, Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  showLabel: string;
  hideLabel: string;
}

/** Password input with a show/hide button at the logical end. Starts hidden; the labels come from the caller's translations. */
export function PasswordInput({ label, error, hint, showLabel, hideLabel, ...rest }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  return (
    <FieldShell label={label} error={error} hint={hint}>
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

export function Textarea({ label, error, hint, ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <FieldShell label={label} error={error} hint={hint}>{(a) => <textarea className="field__control" {...a} {...rest} />}</FieldShell>;
}

export function Select({ label, error, hint, children, ...rest }: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <FieldShell label={label} error={error} hint={hint}>
      {(a) => (
        <select className="field__control" {...a} {...rest}>
          {children}
        </select>
      )}
    </FieldShell>
  );
}
