import { env } from '../../../config/env';
import { tokenStore } from '../../auth/token-store';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly fields?: Record<string, string>,
  ) {
    super(code);
  }
}
