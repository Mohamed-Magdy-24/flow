import { isCommonPassword } from './common-passwords.js';

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export interface PasswordContext {
  email?: string | undefined;
  fullName?: string | undefined;
}

/**
 * Returns the reasons a new password is not acceptable (empty when it is acceptable). Length is what counts most;
 * the rest stops the choices that are guessed first: a common password, the account's own email or name, one
 * repeated character, and a plain run such as "12345678" or "abcdefgh".
 */
export function passwordProblems(password: string, ctx: PasswordContext = {}): string[] {
  const problems: string[] = [];
  if (password.length < PASSWORD_MIN_LENGTH) return ['too_short'];
  if (password.length > PASSWORD_MAX_LENGTH) return ['too_long'];
  if (isCommonPassword(password)) problems.push('common');
  const lower = password.toLowerCase();
  const localPart = ctx.email?.split('@')[0]?.toLowerCase() ?? '';
  if (localPart.length >= 4 && lower.includes(localPart)) problems.push('contains_email');
  const nameParts = (ctx.fullName ?? '').toLowerCase().split(/\s+/u).filter((p) => p.length >= 4);
  if (nameParts.some((part) => lower.includes(part))) problems.push('contains_name');
  if (/^(.)\1+$/u.test(password)) problems.push('repeated');
  if (isPlainRun(lower)) problems.push('sequence');
  return problems;
}

/** True when the whole password is one ascending or descending run of letters or digits, such as "abcdefgh" or "87654321". */
function isPlainRun(s: string): boolean {
  if (s.length < PASSWORD_MIN_LENGTH) return false;
  const step = s.charCodeAt(1) - s.charCodeAt(0);
  if (Math.abs(step) !== 1) return false;
  for (let i = 1; i < s.length; i++) {
    if (s.charCodeAt(i) - s.charCodeAt(i - 1) !== step) return false;
  }
  return true;
}
