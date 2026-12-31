/**
 * What a word and a number may contain, in one place.
 *
 * Two rules he set for the whole software: a name carries no digits, and a field that takes a number
 * carries no letters. They are domain rules, not screen rules, so every door into the data asks the
 * same function: the sign-up form, the account an administrator creates, a location, a department, a
 * role, a paper type, a spreadsheet import and a configuration file. A screen that forgot one would
 * let in a row the next screen refuses.
 */

/** The company domain: a Flow address is `name@flow`, or a subdomain of it such as `name@flow.com`. */
const COMPANY_EMAIL = /^[^\s@]+@flow(?:\.[a-z0-9-]+)*$/i;

/** Why an address is not a company address. */
export type EmailDomainProblem = 'email_domain';

export function emailDomainProblem(email: string): EmailDomainProblem | null {
  const address = email.trim();
  if (address.length > 254) return 'email_domain';
  return COMPANY_EMAIL.test(address) ? null : 'email_domain';
}

/**
 * Whether an address is written as an address at all. The company check above is the rule for a new
 * account; this shape is what sign-in uses, because an account created before the rule keeps the
 * address it has, and a stricter shape would lock that person out of their own account.
 */
export function emailShapeProblem(email: string): 'email_shape' | null {
  const address = email.trim();
  if (address.length < 3 || address.length > 254 || /\s/.test(address)) return 'email_shape';
  const at = address.lastIndexOf('@');
  if (at <= 0 || at === address.length - 1) return 'email_shape';
  return null;
}

/** The longest name any entity carries today; the form schemas hold the same figure. */
export const NAME_MAX_LENGTH = 120;

/** Why a name is not acceptable. Empty when it is. */
export type NameProblem = 'name_empty' | 'name_digits' | 'name_too_long' | 'name_control';

/**
 * A name: at least one letter or symbol, no digit anywhere, no control character.
 *
 * Only digits are refused, not punctuation or a second script: a person writes their name in Arabic
 * or in English, and "شركة النيل للصناعات" and "Nile Industries (Egypt)" are both names. A digit is
 * what makes a name a code by accident, and that is the mistake this rule exists to stop.
 */
export function nameProblems(value: string): NameProblem[] {
  const name = value.trim();
  const problems: NameProblem[] = [];
  if (name === '') problems.push('name_empty');
  if (/\p{Nd}/u.test(name)) problems.push('name_digits');
  if (name.length > NAME_MAX_LENGTH) problems.push('name_too_long');
  if (/\p{Cc}/u.test(name)) problems.push('name_control');
  return problems;
}

/** Why a number written as text is not acceptable. Empty when it is. */
export type NumberProblem = 'number_empty' | 'number_letters';

/**
 * A number written as text: a letter anywhere is the refusal, and that is all this rule judges.
 * Whether the figure itself is well formed (digits, one decimal point, no minus where none belongs)
 * belongs to the field's own schema, which knows what the number is for.
 */
export function numberTextProblems(value: string): NumberProblem[] {
  const text = value.trim();
  const problems: NumberProblem[] = [];
  if (text === '') problems.push('number_empty');
  if (/\p{L}/u.test(text)) problems.push('number_letters');
  return problems;
}
