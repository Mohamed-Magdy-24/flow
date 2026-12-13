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

const STATUS: Record<ErrorCode, number> = {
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
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.httpStatus = STATUS[code];
  }
}

export const unauthorized = (message = 'Authentication required') => new AppError('unauthorized', message);
export const forbidden = (message = 'Not allowed') => new AppError('forbidden', message);
export const passwordChangeRequired = () =>
  new AppError('password_change_required', 'Change your password before you continue');
export const notFound = (message = 'Not found') => new AppError('not_found', message);
export const conflict = (message: string, fields?: Record<string, string>) => new AppError('conflict', message, fields);
export const invalid = (message: string, fields?: Record<string, string>) =>
  new AppError('validation_failed', message, fields);
export const tooBusy = (message: string) => new AppError('too_busy', message);
