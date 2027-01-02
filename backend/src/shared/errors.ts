export type ErrorCode =
  | 'bad_request'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'validation_failed'
  | 'locked'
  | 'too_busy'
  | 'password_change_required';

const STATUS: { [K in ErrorCode]: number } = {
  bad_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  validation_failed: 422,
  locked: 423,
  too_busy: 429,
  password_change_required: 403,
};

export class AppError extends Error {
  readonly httpStatus: number;

  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly fields?: {[key: string]: string},
    /** The code of the rule that refused the action, when a rule refused it. */
    readonly rule?: string,
    /** Why the rules refused: a rule decided, a hard deny decided, or no rule allowed the action. */
    readonly ruleReason?: 'rule' | 'hard-deny' | 'no-matching-rule',
  ) {
    super(message);
    this.httpStatus = STATUS[code];
  }
}

export const unauthorized = (message = 'Authentication required') => new AppError('unauthorized', message);
export const forbidden = (message = 'Not allowed', rule?: string, ruleReason?: 'rule' | 'hard-deny' | 'no-matching-rule') =>
  new AppError('forbidden', message, undefined, rule, ruleReason);
/**
 * A refusal that names its cause as a reason code the screens translate. "You are not allowed to do
 * that" is what a person reads when the server knew exactly why and said nothing; this carries the
 * why, so the sentence can name it in the reader's language.
 */
export const forbiddenBecause = (reason: string, message: string) => new AppError('forbidden', message, { reason });

export const passwordChangeRequired = () =>
  new AppError('password_change_required', 'Change your password before you continue');
export const notFound = (message = 'Not found') => new AppError('not_found', message);
export const conflict = (message: string, fields?: {[key: string]: string}) => new AppError('conflict', message, fields);
export const invalid = (message: string, fields?: {[key: string]: string}) =>
  new AppError('validation_failed', message, fields);
export const tooBusy = (message: string) => new AppError('too_busy', message);
/** A temporary lock: the refusal names how long it lasts, so the screen can say "in 15 minutes". */
export const locked = (message: string, fields?: {[key: string]: string}) => new AppError('locked', message, fields);
