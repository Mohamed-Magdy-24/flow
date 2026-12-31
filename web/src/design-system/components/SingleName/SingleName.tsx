import { Input } from '../Field/Field';

/** A name written once: the two columns the data keeps, filled from one field. */
export interface SingleNameValue {
  readonly nameEn: string;
  readonly nameAr: string;
}

export interface SingleNameInputProps {
  label: string;
  value: SingleNameValue;
  onChange: (next: SingleNameValue) => void;
  required?: boolean | undefined;
  error?: string | undefined;
  hint?: string | undefined;
  maxLength?: number | undefined;
}

/**
 * One name field. He asked for it plainly: the person writes the name in Arabic or English as he
 * likes, and the two separate name fields go away. The typed name fills both columns the data
 * keeps, so every screen reads the same name in either language, and the English column stays in
 * the data for import without ever being a field on a screen.
 */
export function SingleNameInput({ label, value, onChange, required, error, hint, maxLength }: SingleNameInputProps) {
  return (
    <Input
      label={label}
      value={value.nameAr || value.nameEn}
      onChange={(event) => onChange({ nameEn: event.target.value, nameAr: event.target.value })}
      maxLength={maxLength ?? 120}
      required={required}
      error={error}
      hint={hint}
      dir="auto"
    />
  );
}
