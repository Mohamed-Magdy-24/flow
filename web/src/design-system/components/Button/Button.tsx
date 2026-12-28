import type { ButtonHTMLAttributes, ReactNode } from 'react';
import './Button.css';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  fullWidth?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  /**
   * In-place confirmation (#33): the action just succeeded, so the button
   * itself says so — a check draws itself in the icon's place and the
   * label stays, so meaning never rides on the animation alone. The
   * button rests (disabled) while confirmed; callers clear it when the
   * action can run again.
   */
  confirmed?: boolean;
  /** Accessible name while confirmed, e.g. "All read". */
  confirmedLabel?: string;
}

export function Button({ variant = 'primary', size = 'md', fullWidth, loading, icon, confirmed, confirmedLabel, children, className, disabled, 'aria-label': ariaLabel, ...rest }: ButtonProps) {
  const classes = ['btn', `btn--${variant}`, size === 'sm' && 'btn--sm', fullWidth && 'btn--full', confirmed && 'btn--confirmed', className].filter(Boolean).join(' ');
  return (
    <button
      type="button"
      className={classes}
      disabled={disabled || loading || confirmed}
      aria-busy={loading || undefined}
      aria-label={confirmed ? (confirmedLabel ?? ariaLabel) : ariaLabel}
      data-confirmed={confirmed || undefined}
      {...rest}
    >
      {loading ? (
        <span className="btn__loading-point" aria-hidden="true" />
      ) : confirmed ? (
        <svg className="btn__confirm-check" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
          <path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
        </svg>
      ) : (
        icon
      )}
      {children}
      {confirmed && confirmedLabel ? (
        <span className="btn__confirm-live" role="status">
          {confirmedLabel}
        </span>
      ) : null}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: ButtonVariant;
  children: ReactNode;
}

export function IconButton({ label, variant = 'secondary', children, className, ...rest }: IconButtonProps) {
  return (
    <button type="button" aria-label={label} title={label} className={['btn', `btn--${variant}`, 'btn--icon', className].filter(Boolean).join(' ')} {...rest}>
      {children}
    </button>
  );
}
